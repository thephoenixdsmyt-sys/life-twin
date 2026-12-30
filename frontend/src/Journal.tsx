import {db} from './supabase'
import GoalProgress from './GoalProgress'
import {useEffect,useState,type FormEvent} from 'react'
import {CalendarDays,ChartNoAxesColumn,Check,Moon,Sun,UserRound} from 'lucide-react'
import {WeeklyPulse,CoachInvite,JournalCoach} from './JournalAssistant'
import {Sparkles} from 'lucide-react'
import {TimeOverview,Planning,PersonalSkills,GoalRecovery,CapacityComparison} from './PersonalTools'
import {Quizzes,readAttempts,Mistakes} from './Learning'
import {Route,Telescope,Target} from 'lucide-react'
import {LearningGoals,remainingSteps, sessionsFor, roadmapText, goalRevision, milestonePrefix, type GoalDraft, type LearningGoal} from './LearningGoals'
import {Backup} from './Backup'
import {Targets} from './Targets'
import Account from './Account'
import {durationMinutes,occupiedMinutes,findOverlaps} from './scheduling'
import {Week,StudySummary,FocusTimer} from './DayTools'
import {Layers,ChevronRight,ChevronLeft,Plus,Ellipsis,PanelLeft,HardDrive,Brain,ClipboardList,CalendarPlus,CheckCheck,Inbox,NotebookPen,BookOpenCheck} from 'lucide-react'
import './journal.css'

const types:Record<string,string>={Study:'minutes',Coding:'minutes',Reading:'pages',Exercise:'minutes',Sleep:'hours',Water:'litres','Screen time':'minutes',Commuting:'minutes',College:'minutes',Assignments:'tasks','Focus session':'minutes','Placement preparation':'minutes',Mood:'rating (1–5)',Energy:'rating (1–5)',Custom:'units'}
export type Entry={sharedMinutes?:number,created?:number,time?:string,id:string,day:string,title:string,category:string,unit:string,planned:number|null,actual:number|null,note:string}
let connection:Promise<IDBDatabase>|undefined
function database(){
 if(!connection)connection=new Promise<IDBDatabase>((resolve,reject)=>{
  const req=indexedDB.open('life-twin-personal-journal',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('entries',{keyPath:'id'})
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)
 })
 return connection
}
export async function entries():Promise<Entry[]>{
 const db=await database()
 return new Promise((resolve,reject)=>{const req=db.transaction('entries').objectStore('entries').getAll();req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})
}
export async function persist(entry:Entry|Entry[],remove=false,replacedIds:string[]=[]){
 const db=await database()
 await new Promise<void>((resolve,reject)=>{const tx=db.transaction('entries','readwrite');const store=tx.objectStore('entries');for(const id of replacedIds)store.delete(id);if(remove&&!Array.isArray(entry))store.delete(entry.id);else for(const item of Array.isArray(entry)?entry:[entry])store.put(item);tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error)})
}
function dateKey(d:Date){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
export function offset(day:string,days:number){const d=new Date(day+'T12:00:00');d.setDate(d.getDate()+days);return dateKey(d)}
const format=(n:number)=>Number(n.toFixed(2)).toLocaleString()
function Review({records,day}:{records:Entry[],day:string}){
 const [period,setPeriod]=useState(7)
 const [metric,selectMetric]=useState('Study')
 const start=offset(day,1-period),items=records.filter(r=>r.day>=start&&r.day<=day)
 const done=items.filter(r=>r.actual!==null),plans=items.filter(r=>r.planned!==null),checked=plans.filter(r=>r.actual!==null)
 const totalFor=(category:string)=>done.filter(r=>r.category===category)
   .reduce((total,r)=>total+(r.unit==='hours'?r.actual!*60:r.actual!),0)
 const days=Array.from({length:period},(_,i)=>offset(start,i))
 const trend=days.map(d=>{
  const rows=items.filter(r=>r.day===d&&r.category===metric)
  return {date:d,planned:rows.reduce((n,r)=>n+(r.planned??0),0),actual:rows.reduce((n,r)=>n+(r.actual??0),0)}
 })
 const peak=Math.max(1,...trend.flatMap(t=>[t.actual,t.planned]))
 const groups=new Map<string,Entry[]>()
 for(const r of items){const k=r.category+' / '+r.unit;groups.set(k,[...(groups.get(k)||[]),r])}
 return <><div className="bar review-bar"><h2>Activity review</h2><select aria-label="Review period" value={period} onChange={e=>setPeriod(+e.target.value)}>{[1,7,30].map(n=><option value={n} key={n}>{n} {n===1?'day':'days'}</option>)}</select></div><p>{start} through {day}</p>
 <div className="cards">{[['Recorded days',new Set(done.map(r=>r.day)).size+' / '+period],['Plans with a result',plans.length?checked.length+' / '+plans.length:'No plans'],['Activities logged',done.length]].map(([k,v])=><article key={k}><small>{k}</small><strong>{v}</strong></article>)}</div>
 <article className="trend"><div className="bar"><h2>Time by day</h2><div className="actions">{['Study','Coding','Sleep','Exercise'].map(m=><button aria-pressed={m===metric} key={m} onClick={()=>selectMetric(m)}>{m}</button>)}</div></div>
 <div className="legend"><span>Planned</span><span>Recorded</span>{metric==='Sleep'?'Hours':'Minutes'}</div>
 {peak===1&&!trend.some(t=>t.actual||t.planned)?<p>No {metric.toLowerCase()} time for these dates.</p>:<div className="trend-bars">{trend.map((t,i)=><div key={t.date} tabIndex={0} aria-label={t.date+' planned '+t.planned+', recorded '+t.actual}>
 <div className="pair"><i style={{height:100*t.planned/peak+'%'}}/><i style={{height:100*t.actual/peak+'%'}}/></div>
 <small>{period<10||i%5===0?Number(t.date.slice(-2)):''}</small>
 <div className="amount">{t.date}<br/>Planned {t.planned} / Recorded {t.actual}</div></div>)}</div>}</article>
 <article><h2>Planned and actual activity</h2>{!items.length?<p>Log your first activity to see your review here.</p>:Array.from(groups.entries()).map(([key,rows])=>{
 const measured=rows.filter(r=>r.actual!==null),targets=rows.filter(r=>r.planned!==null),rating=rows[0].unit===types.Mood
 const summarize=(values:number[])=>values.length?format(values.reduce((a,b)=>a+b,0)/(rating?values.length:1)):'—'
 return <section className="row" key={key}><div><b>{rows[0].category}</b><p>{rating?'Average rating':rows[0].unit}</p></div><span>Planned {summarize(targets.map(r=>r.planned!))}</span><span>Actual {summarize(measured.map(r=>r.actual!))}</span></section>})}</article>
 <article><h2>What your entries show</h2>
 {checked.length>0?<p>{checked.filter(r=>r.actual!>=r.planned!).length} of {checked.length} reviewed plans reached their entered amount.</p>:<p>No planned activities have been reviewed in this period.</p>}
 {plans.length>checked.length&&<p>{plans.length-checked.length} planned {plans.length-checked.length===1?'activity awaits':'activities await'} a result.</p>}
 {done.length>0&&<><dl>{[['Study','min',1],['Coding','min',1],['Sleep','h',60]].map(([category,unit,divisor])=><div className="row" key={category}><dt>{category} time</dt><dd>{done.some(entry=>entry.category===category)?format(totalFor(String(category))/Number(divisor))+' '+unit:'No entries'}</dd></div>)}</dl><h3>Recorded history</h3>{[...done].sort((a,b)=>b.day.localeCompare(a.day)).map(r=><div className="row" key={r.id}><time>{r.day}</time><b>{r.title}</b><span>{r.actual} {r.unit}</span></div>)}</>}</article>
 {plans.some(r=>r.actual===null)&&<article><h2>Awaiting a result</h2>{plans.filter(r=>r.actual===null).map(r=><p key={r.id}>{r.day} · {r.title} · {r.planned} {r.unit}</p>)}</article>}</>
}
function useAccountHistory(day:string, tab:string) {
 const [user,setUser]=useState('')
 const [entries,setEntries]=useState<Entry[]>([])
 const [error,setError]=useState('')
 useEffect(()=>{
   if(!db)return
   const {data}=db.auth.onAuthStateChange((_,session)=>{
     setUser(session?.user.id ?? '')
   })
   return ()=>data.subscription.unsubscribe()
 },[])
 useEffect(()=>{
   setEntries([])
   setError('')
   if(!db || !user || !['My day','My progress'].includes(tab))return
   let live=true
   db.from('activities').select('id,activity_date,kind,quantity,unit')
     .eq('user_id',user).gte('activity_date',offset(day,-29)).lte('activity_date',day)
     .order('activity_date',{ascending:false}).then(({data,error})=>{
       if(!live)return
       if(error){setError(error.message);return}
       const rows:Entry[]=[]
       for(const item of data){
         const name=item.kind.replace(/ \(sample\)$/i,'').trim().toLowerCase()
         const category=Object.keys(types).find(key=>key.toLowerCase()===name)
         if(!category)continue
         const unit=types[category]
         const source=item.unit.trim().toLowerCase()
         let actual=Number(item.quantity)
         if(unit==='hours'||unit==='minutes'){
           if(['h','hour','hours'].includes(source))actual*=60
           else if(!['minute','minutes','min'].includes(source))continue
           if(unit==='hours')actual/=60
         }else if(unit!==source)continue
         rows.push({id:'account/'+item.id,day:item.activity_date,category,unit,actual,
           title:item.kind,planned:null,note:''})
       }
       setEntries(rows)
     })
   return ()=>{live=false}
 },[day,tab,user])
 return {user,entries,error}
}

export default function Journal(){
 const [compact,setCompact]=useState(localStorage.getItem('compact-sidebar')==='on')
 const [tab,go]=useState(route),[day,date]=useState(dateKey(new Date())),[records,list]=useState<Entry[]>([]),[notice,say]=useState(''),[mode,setMode]=useState<'plan'|'log'>(()=>sessionStorage.getItem('last-activity-mode-'+dateKey(new Date()))==='log'?'log':'plan'),[editing,edit]=useState<Entry|null>(null),[category,choose]=useState('Study'),[formKey,reset]=useState(0),[busy,wait]=useState(false),[dark,theme]=useState(localStorage.theme==='dark')
 const today=dateKey(new Date())
 const [prompt,setPrompt]=useState(''),[showForecast,setShowForecast]=useState(false)
 const [coachTarget,setCoachTarget]=useState<{goal:LearningGoal,requestId:string}>()
 const [quizGoalId,setQuizGoal]=useState(sessionStorage.quizGoal||'')
 const [conflicts,setConflicts]=useState<Entry[]>([])
 const [more,setMore]=useState(false),[recoveryGoal,setRecoveryGoal]=useState(''),[quizTopic,setQuizTopic]=useState(sessionStorage.quizTopic||'Programming')
 const primaryTabs=[['My day',CalendarDays],['My progress',ChartNoAxesColumn],['AI coach',Sparkles],['Learning goals',Target]] as const
 const toolTabs=[['Recovery planner',Route],['Future simulator',Telescope],['Skill gaps',Brain],['Practice quizzes',BookOpenCheck],['Account',UserRound]] as const
 function route(){
  const page=new URLSearchParams(location.search).get('page')
  return ['My day','My progress','AI coach','Learning goals','Recovery planner','Future simulator','Skill gaps','Practice quizzes','Review mistakes','Account'].find(name=>name===page)??(location.search.includes('account=1')?'Account':'My day')
 }
 useEffect(()=>{
  const back=()=>{go(route());say('');setMore(false)}
  window.addEventListener('popstate',back)
  return()=>window.removeEventListener('popstate',back)
 },[])
 function navigate(next:string){
  if(tab!==next){const url=new URL(location.href);url.searchParams.delete('account');url.searchParams.set('page',next);history.pushState({},'',url)}
  go(next);setMore(false);say('');window.scrollTo(0,0)}
 function practice(topic:string,goal?:LearningGoal){sessionStorage.removeItem('quizStep');sessionStorage.quizTopic=topic;sessionStorage.quizGoal=goal?.id||'';setQuizTopic(topic);setQuizGoal(goal?.id||'');navigate('Practice quizzes')}
 function recover(goal:LearningGoal){setRecoveryGoal(goal.id);navigate('Recovery planner')}

 const [goals,setGoals]=useState<LearningGoal[]>(()=>{
  try{return JSON.parse(localStorage.getItem('life-twin-learning-goals')||'[]')}catch{return []}
 })
 async function saveGoal(draft:GoalDraft,existingId?:string,keepSchedule=false){
  const existing=goals.find(goal=>goal.id===existingId)
  if(existingId&&!existing)throw Error('This goal is no longer available.')
  const plan=existing?goalRevision(existing,draft,await entries(),keepSchedule):null
  const id=existing?.id??crypto.randomUUID()
  const goal={...draft,id,steps:plan?.steps??draft.steps}
  goal.roadmap=roadmapText(goal)
  const next=existing?goals.map(item=>item.id===id?goal:item):[...goals,goal]
  const key='life-twin-learning-goals'
  localStorage.setItem(key,JSON.stringify(next))
  try{
   if(plan?.removedSessions.length)await persist([],false,plan.removedSessions.map(session=>session.id))
  }catch(error){
   localStorage.setItem(key,JSON.stringify(goals))
   throw error
  }
  setGoals(next)
  if(plan?.removedSessions.length)list(await entries())
  navigate('Learning goals')
  return id
 }
 async function queueGoal(goal:LearningGoal,index:number){
  const step=goal.steps[index]
  const sessions=sessionsFor(records,goal,index)
  const remaining=step.minutes-sessions.reduce((total,entry)=>total+(entry.actual??0),0)
  const sequence=Math.max(-1,...sessions.map(entry=>Number(entry.id.split('/')[2]??0)).filter(Number.isFinite))+1
  const sessionId=milestonePrefix(goal,index)+'/'+sequence
  let scheduledDay=day
  let available=0
  for(let i=0;i<90;i++){
   scheduledDay=offset(day,i)
   if(scheduledDay<today)continue
   if(goal.deadline&&scheduledDay>goal.deadline){say("No time before the deadline. Revise the goal to extend it.");return}
   if(goal.weekdays_only&&[0,6].includes(new Date(scheduledDay+'T12:00:00').getDay()))continue
   const used=records.filter(r=>r.day===scheduledDay&&r.id.startsWith(goal.id+'/'))
    .reduce((sum,r)=>sum+(r.actual??r.planned??0),0)
   available=Math.floor(Math.min(1440-occupiedMinutes(records,scheduledDay),remaining,(goal.session_minutes??180)-used))
   if(available>0)break
  }
  if(remaining<=0||sessions.some(entry=>entry.actual===null))return
  if(available<=0){say('No available learning time in the next 90 days.');return}
  try{
   await persist({id:sessionId,created:Date.now(),day:scheduledDay,title:step.title,category:'Study',unit:'minutes',planned:available,actual:null,note:goal.title})
   await refresh();clear();date(scheduledDay);navigate('My day');say('Milestone added to the day queue.')
  }catch{say('Unable to queue this milestone.')}
 }
 function openCoach(question:string){setCoachTarget(undefined);setPrompt(question);navigate('AI coach')}
 function revise(goal:LearningGoal){
  setCoachTarget({goal,requestId:crypto.randomUUID()})
  navigate('AI coach')
 }
 async function refresh(){list(await entries())}
 useEffect(()=>{const sync=()=>refresh().catch(()=>say('Unable to read this browser’s activity journal.'));sync();window.addEventListener('focus',sync);return()=>window.removeEventListener('focus',sync)},[])
 useEffect(()=>{document.documentElement.dataset.theme=dark?'dark':'light';localStorage.theme=dark?'dark':'light'},[dark])
 const draftKey='activity-draft-'+day+'-'+mode+'-'+(editing?.id||'new')
 const draft=JSON.parse(sessionStorage.getItem(draftKey)||'{}')
 useEffect(()=>{
  if(draft.category&&types[draft.category])choose(draft.category)
 },[draftKey])
 function quick(m:'log'|'plan'){
  clear();setMode(m)
  requestAnimationFrame(()=>{
   document.getElementById('entry-form')?.scrollIntoView({block:'start'})
   document.querySelector<HTMLInputElement>('#entry-form input[name=title]')?.focus({preventScroll:true})
  })
 }
 async function movePlan(r:Entry,d:string){
  const g=goals.find(g=>r.id.startsWith(g.id+'/'))
  const moved={...r,day:d}
  const used=records.filter(x=>x.day===d&&g&&x.id.startsWith(g.id+'/')).reduce((n,x)=>n+(x.actual??x.planned??0),0)
  if(d<today||findOverlaps(moved,records).length||occupiedMinutes(records,d)+durationMinutes(r,r.planned)>1440||
    (g&&((g.weekdays_only&&[0,6].includes(new Date(d+'T12:00:00').getDay()))||(g.deadline&&d>g.deadline)||used+(r.planned??0)>(g.session_minutes??180)))){
   say('Choose a future or current day with room for this plan and no conflicts.');return
  }
  try{await persist(moved);await refresh();clear();say('Plan moved to '+d)}catch{say('Could not move plan.')}
 }
 function clear(){edit(null);choose('Study');setConflicts([]);reset(k=>k+1)}
 async function save(e:FormEvent<HTMLFormElement>){e.preventDefault();const f=new FormData(e.currentTarget);const title=String(f.get('title')).trim();if(mode==='log'&&day>today){say('You can plan for a future date. Record the result on or after that day.');return;}if(!title){say('Enter an activity name.');return}
 const value=(name:string)=>f.has(name)&&f.get(name)!==''?Number(f.get(name)):null
 const item={sharedMinutes:value('shared')??0,created:editing?.created??Date.now(),time:String(f.get('time')||''),id:editing?.id||crypto.randomUUID(),day,title,category,unit:category==='Custom'?String(f.get('unit')).trim():types[category],planned:value('planned'),actual:value('actual'),note:String(f.get('note')||'').trim()}
 if(!item.unit){say('Enter a unit for this activity.');return}
 const max=category==='Sleep'?24:item.unit==='minutes'&&category!=='Custom'?1440:Infinity
 const sleepAlready=category==='Sleep'?records.filter(r=>r.day===day&&r.category==='Sleep'&&r.id!==item.id).reduce((sum,r)=>sum+(r.actual??0),0):0
 if([item.planned,item.actual].some(amount=>amount!==null&&(!Number.isFinite(amount)||amount<0||amount>max))
  ||(category==='Sleep'&&item.actual!==null&&item.actual+sleepAlready>24)){
  say(category==='Sleep'?'Sleep cannot exceed 24 hours in one day.':'Enter a duration of 0 to 1440 minutes.');return
 }
 const duration=durationMinutes(item,item.actual??item.planned)
 const occupied=occupiedMinutes(records.filter(r=>r.id!==item.id),day)
 if(item.sharedMinutes>Math.min(duration,occupied)||duration>1440){say('Shared minutes must fit both activities. A single activity cannot exceed 24 hours.');return}
 if(duration>0&&occupied+duration-item.sharedMinutes>1440){
  say('This would exceed 24 hours. Correct the duration or enter minutes already counted in another activity.');return
 }
 const linked=goals.find(g=>item.id.startsWith(g.id+'/'))
 if(linked&&mode==='plan'){
  const used=records.filter(r=>r.id!==item.id&&r.day===day&&r.id.startsWith(linked.id+'/')).reduce((sum,r)=>sum+(r.actual??r.planned??0),0)
  if(used+duration>(linked.session_minutes??180)){say('This exceeds the daily goal limit. Use recovery to split the work.');return}
 }
 const overlaps=mode==='plan'?findOverlaps(item,records):[]
 setConflicts(overlaps)
 if(overlaps.length)return
 wait(true)
 const repeat=Number(f.get('repeat')||1)
 const batch=Array.from({length:repeat},(_,i)=>i?{...item,id:crypto.randomUUID(),day:offset(day,i*Number(f.get('interval')||1))}:item)
 for(const copy of batch.slice(1)){
  if(findOverlaps(copy,records).length||occupiedMinutes(records,copy.day)+duration>1440){say('Conflict on '+copy.day+'. No repeats saved.');return}
 }
 try{await persist(batch);sessionStorage.removeItem(draftKey);sessionStorage.removeItem('last-activity-mode-'+day);await refresh();clear();say(item.actual===null?'Activity added to your queue.':'Activity recorded.')}catch{say('Could not save the activity. Check browser storage and retry.')}finally{wait(false)}
 }
 function open(r:Entry,m:'plan'|'log'){setConflicts([]);edit(r);choose(r.category);setMode(m);reset(k=>k+1);document.getElementById('entry-form')?.scrollIntoView({block:'center'})}
 async function savePlan(title:string,category:string,allocation:number[]){
  await persist(allocation.flatMap((n,i)=>n>0?[{id:crypto.randomUUID(),created:Date.now(),day:offset(day,i),title,category,unit:'minutes',planned:n,actual:null,note:''}]:[]))
  await refresh()
 }
 async function moveToday(entry:Entry){
  const goal=goals.find(item=>entry.id.startsWith(item.id+'/'))
  if(goal?.deadline&&today>goal.deadline){say("Revise the deadline before moving this session.");return}
  if(goal?.weekdays_only&&[0,6].includes(new Date(today+'T12:00:00').getDay())){
   say('This goal is scheduled for weekdays. Use the recovery planner to choose another date.');return
  }
  const planned=entry.planned??0
  if(occupiedMinutes(records,today)+durationMinutes(entry,planned)>1440){say('This would exceed 24 hours today.');return}
  const alreadyScheduled=goal?records.filter(r=>r.day===today&&r.id.startsWith(goal.id+'/'))
   .reduce((total,r)=>total+(r.actual??r.planned??0),0):0
  if(goal&&alreadyScheduled+planned>(goal.session_minutes??180)){
   say('This session exceeds the daily goal budget. Use recovery to split the practice across available days.');return
  }
  try{
   await persist({...entry,sharedMinutes:0,day:today,time:undefined})
   await refresh();clear();date(today);say('Session moved to today.')
  }catch{say('Unable to move this session.')}
 }
 const account=useAccountHistory(day,tab)
 const [includeSamples,setIncludeSamples]=useState(true)
 const hasSamples=account.entries.some(entry=>entry.title.endsWith(' (sample)'))
 const cloudEntries=account.entries.filter(entry=>includeSamples||!entry.title.endsWith(' (sample)'))
 const displayRecords=[...records,...cloudEntries]
 const accountToday=cloudEntries.filter(entry=>entry.day===day)
 const sampleControl=hasSamples&&<label className="row">
   <input type="checkbox" checked={includeSamples} onChange={event=>setIncludeSamples(event.target.checked)}/>
   Include sample activities in charts and totals
 </label>
 const overdue=records.filter(r=>r.actual===null&&r.day<day&&r.day<today).sort((a,b)=>a.day.localeCompare(b.day))
 const daily=records.filter(r=>r.day===day).sort((a,b)=>(a.time||"24:00").localeCompare(b.time||"24:00")||(a.created||0)-(b.created||0))
 const nextGoal=goals.find(g=>remainingSteps(records,g).some(n=>n>0))
 const nextIndex=nextGoal?remainingSteps(records,nextGoal).findIndex(n=>n>0):-1
 const scheduled=nextGoal&&sessionsFor(records,nextGoal,nextIndex).find(r=>r.actual===null)
 const attempts=readAttempts(),latest=attempts[0],missed=attempts.find(a=>a.grade.score<a.grade.total)
 const cards=(items:Entry[])=>items.map(r=><section className="row" key={r.id}><div><b>{r.time? " "+r.time+" - ":""}{r.title}</b><p>{r.category} · {r.actual===null?'Planned '+r.planned:'Logged '+r.actual} {r.unit}{r.actual!==null&&r.planned!==null?' / '+r.planned+' planned':''}</p>{!!r.sharedMinutes&&<small>{r.sharedMinutes} shared minutes</small>}{r.note&&<p>{r.note}</p>}</div><div className="actions">{r.actual===null&&day<=today&&<button onClick={()=>open(r,'log')}><Check size={16}/>Record result</button>}<button onClick={()=>open(r,r.actual===null?'plan':'log')}>Edit</button><button onClick={async()=>{if(!confirm('Delete this activity?'))return;try{await persist(r,true);await refresh();if(editing?.id===r.id)clear();say('Activity deleted.')}catch{say('Could not delete the activity.')}}}>Delete</button></div></section>)
 useEffect(()=>{
  if(!/^(Activity (added|recorded|deleted)|Milestone added|Plan moved|Session moved)/.test(notice))return
  const id=setTimeout(()=>say(''),4200)
  return()=>clearTimeout(id)
 },[notice])
 const changeDay=(d:string)=>{if(d){date(d);if(d>today)setMode('plan');clear();say('')}}
 const when=new Date(day+'T12:00:00')
 const descriptions:Record<string,string>={
 'AI coach':'Explore an idea, plan your studies or review your week.',
 'My progress':'Compare your plans with what you recorded.',
 'Learning goals':'Turn a roadmap into daily practice.',
 'Practice quizzes':'Test what you know and revisit missed concepts.',
 'Skill gaps':'Compare your practice results with the skills your role needs.',
 'Future simulator':'See how a change in pace affects your plans.',
 'Recovery planner':'Find time for unfinished work around your commitments.',
 'Account':'Manage local backups and encrypted account transfers.',
 'Review mistakes':'Revisit your answers and schedule your next review.'}
 const navItem=([name,Icon]:readonly [string,typeof Target])=><button key={name} title={name} aria-label={name} aria-current={tab===name?'page':undefined} onClick={()=>navigate(name)}><Icon size={18}/>{name}</button>
 return <div className={compact?"studio compact":"studio"} data-page={tab}><aside>
 <h2 className="brand"><span><Layers size={23}/></span>Life Twin <small>AI</small></h2>
 <nav aria-label="Workspace"><small>Workspace</small>
 {primaryTabs.map(navItem)}
 <button className="more-tools" aria-current={toolTabs.some(([name])=>name===tab)?'page':undefined} aria-expanded={more} aria-controls="workspace-tools" onClick={()=>setMore(!more)}><Ellipsis size={18}/>More</button>
 <div id="workspace-tools" className={more?'tools-open':''}>
 <small>Planning</small>{toolTabs.slice(0,2).map(navItem)}
 <small>Learning</small>{toolTabs.slice(2,4).map(navItem)}
 <div className="account-link">{navItem(toolTabs[4])}</div></div>
 </nav><div className="storage"><HardDrive size={16}/>Saved in this browser</div></aside>
 <main><header className="topbar"><div className="crumb"><button className="toggle-rail" aria-label={compact?'Expand navigation':'Collapse navigation'} onClick={()=>{localStorage.setItem('compact-sidebar',compact?'off':'on');setCompact(!compact)}}><PanelLeft size={17}/></button>Workspace<ChevronRight size={14}/><b>{tab}</b></div>
 <div className="date-tools">{tab!=='Account'&&<>
 {day!==today&&<button onClick={()=>changeDay(today)}>Today</button>}
 <div className="date-picker">
 <button aria-label="Previous day" onClick={()=>changeDay(offset(day,-1))}><ChevronLeft size={16}/></button>
 <label><CalendarDays size={16}/>{when.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})}<input aria-label="Journal date" type="date" value={day} onClick={e=>{try{e.currentTarget.showPicker?.()}catch{e.currentTarget.focus()}}} onChange={e=>changeDay(e.target.value)}/></label>
 <button aria-label="Next day" onClick={()=>changeDay(offset(day,1))}><ChevronRight size={16}/></button>
 </div></>}
 <button className="theme" aria-label={(dark?'Light':'Dark')+' mode'} title={(dark?'Light':'Dark')+' mode'} onClick={()=>theme(!dark)}>{dark?<Sun size={18}/>:<Moon size={18}/>}</button>
 </div></header>
 {tab!=='My day'&&<div className="page-title"><h1>{tab}</h1><p>{descriptions[tab]}</p></div>}
 {account.error&&<p role="alert">{account.error}</p>}<div hidden={tab!=='AI coach'}><JournalCoach initial={prompt} records={records} day={day} goals={goals} revisionRequest={coachTarget} saveGoal={saveGoal}/></div>
 {tab==='AI coach'?null:tab==='Account'?<div className='account-panels'><Backup/><Account/>{goals.length>0&&<article><h2>Learning goals on this device</h2>{goals.map(goal=><p key={goal.id}>{goal.title} · {remainingSteps(records,goal).reduce((sum,n)=>sum+n,0)} minutes left</p>)}</article>}</div>:tab==='Learning goals'?<><Targets manage {...{day,records,goals}}/><LearningGoals goals={goals} records={records} queue={queueGoal} recover={recover} practice={practice} revise={revise} openCoach={()=>openCoach('Help me create a learning roadmap')}/></>:tab==='Recovery planner'?<><GoalRecovery key={day+recoveryGoal} day={day} goals={goals} initial={recoveryGoal} records={records} save={async (schedule,replacedIds)=>{await persist(schedule,false,replacedIds);await refresh()}}/><details><summary>Plan work for another project</summary><Planning key={'recovery'+day} mode='recovery' records={records} day={day} savePlan={savePlan}/></details></>:tab==='Future simulator'?<><CapacityComparison key={day+JSON.stringify(records)} day={day} records={records}/><button aria-expanded={showForecast} onClick={()=>setShowForecast(!showForecast)}>Experimental forecast</button>{showForecast&&<><p>This optional model uses synthetic student histories. Its probabilities describe the model scenario and cannot establish your personal chances.</p><Planning key={'simulation'+day} mode='simulation' records={records} day={day} savePlan={savePlan}/></>}</>:tab==='Skill gaps'?<PersonalSkills practice={practice} goals={goals} records={records}/>:tab==='Review mistakes'&&missed?<Mistakes attempt={missed} close={()=>practice(missed.topic)}/>:tab==='Practice quizzes'?<Quizzes initialTopic={sessionStorage.quizTopic||quizTopic} goal={goals.find(g=>g.id===quizGoalId)}/>:tab==='My progress'?<>{sampleControl}<Review records={displayRecords} day={day}/>{account.user&&<GoalProgress db={db!} user={account.user} key={account.user}/>}<Targets {...{day,records,goals}}/></>:<>
 <section className="day-cover">
 <div className="cover-copy"><div className="eyebrow">{when.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'})}</div>
 <h1>My day</h1><div className="cover-stats"><span>{daily.filter(r=>r.actual===null).length} in queue</span><span>{daily.filter(r=>r.actual!==null).length+accountToday.length} recorded</span><span>{goals.length} learning {goals.length===1?'goal':'goals'}</span></div>
 <div className="actions fast"><button disabled={day>today} onClick={()=>quick('log')}><Plus size={17}/>Quick log</button><button onClick={()=>quick('plan')}><CalendarPlus size={16}/>Add plan</button></div></div>
 </section>
 {sampleControl}<TimeOverview entries={[...daily,...accountToday]} day={day} records={displayRecords}/>{account.user&&<GoalProgress db={db!} user={account.user} key={account.user}/>}<Targets {...{day,records,goals}}/>
 <div className="tools">
 <StudySummary {...{records,goals,day}} practice={()=>navigate('Review mistakes')}/>
 <FocusTimer log={async minutes=>{
  if(occupiedMinutes(records,today)+minutes>1440)throw Error()
  await persist({id:crypto.randomUUID(),title:'Focus session',category:'Focus session',unit:'minutes',day:today,planned:null,actual:minutes,note:'',created:Date.now()});await refresh()
 }}/>
 <Week day={day} records={records} select={d=>{date(d);clear();setMode('plan')}} move={movePlan}/>
 </div>
 <div className="desk"><div className="desk-primary">
 <article className="day-queue"><div className="panel-head"><ClipboardList size={20}/><h2>Day queue</h2><span className="badge">{daily.filter(r=>r.actual===null).length}</span><button className="text-action" onClick={()=>quick('plan')}><Plus size={15}/>Add activity</button></div>
 {overdue.length>0&&<section><h3>Overdue sessions</h3>{overdue.map(entry=><div className="row" key={entry.id}>
 <div><b>{entry.title}</b><p>{entry.planned} {entry.unit} - Scheduled for {entry.day}</p></div>
 <div className="actions"><button onClick={()=>void moveToday(entry)}>Move to today</button>
 <button onClick={()=>{date(entry.day);open(entry,'log')}}>Record past result</button></div></div>)}</section>}{daily.find(r=>r.actual===null)?<><h3>Next up</h3>{cards(daily.filter(r=>r.actual===null))}</>:<div className="empty"><span><Inbox size={26}/></span><b>No activities queued for this date.</b><p>Add a plan or schedule a milestone from Learning goals.</p></div>}</article>
 <article id="entry-form"><div className="panel-head"><NotebookPen size={20}/><h2>{editing?'Update activity':'Add an activity'}</h2></div>{!editing&&<div className="actions">{(['plan','log'] as const).map(m=><button key={m} disabled={m==='log'&&day>today} aria-pressed={mode===m} onClick={()=>{setMode(m);clear();say('')}}>{m==='plan'?'Plan an activity':'Log an activity'}</button>)}</div>}
 {day>today&&<p>Future dates are for planning. You can log results on or after the activity date.</p>}<form key={draftKey+formKey} onSubmit={save} onChange={e=>{
 setConflicts([])
 const fields=Object.fromEntries(new FormData(e.currentTarget))
 if(!editing)sessionStorage.setItem('last-activity-mode-'+day,mode)
 sessionStorage.setItem(draftKey,JSON.stringify({...fields,category:e.currentTarget.querySelector('select')?.value}))
 }}><label>Activity name<input name="title" maxLength={160} required placeholder="e.g. Practice SQL joins" defaultValue={draft.title??editing?.title}/></label><div className="formpair"><label>Category<select value={category} disabled={editing?.id.includes('/')} onChange={e=>choose(e.target.value)}>{Object.keys(types).map(t=><option key={t}>{t}</option>)}</select></label>{category==='Custom'&&<label>Unit<input name="unit" required defaultValue={draft.unit??editing?.unit} placeholder="e.g. lessons"/></label>}
 {(mode==='plan'||editing?.planned!=null)&&<label>Planned amount ({types[category]})<input name="planned" type="number" required step="any" min={types[category]===types.Mood?1:0} max={types[category]===types.Mood?5:undefined} defaultValue={draft.planned??editing?.planned??''}/></label>}
 {mode==='log'&&<label>Actual amount ({types[category]})<input name="actual" type="number" required step="any" min={types[category]===types.Mood?1:0} max={types[category]===types.Mood?5:undefined} defaultValue={draft.actual??editing?.actual??''}/></label>}</div>
  {mode==='log'&&category!=='Sleep'&&<details><summary>Overlapping activities</summary><label>Minutes already counted in another activity<input name="shared" type="number" min="0" step="any" defaultValue={draft.shared??editing?.sharedMinutes??''}/></label><small>For example, a coding session during study time. Both category totals remain visible.</small></details>}
 {mode==='plan'&&!editing&&<details><summary>Repeat activity</summary><label>Occurrences including first<input type="number" min={1} max={90} name="repeat" defaultValue={draft.repeat||1}/></label><label>Repeat every<select name="interval" defaultValue={draft.interval||1}><option value="1">Day</option><option value="7">Week</option></select></label></details>}
 <label>Time (optional)<input type="time" name="time" defaultValue={draft.time??editing?.time}/></label>{conflicts.length>0&&<div className="schedule-conflict" role="alert"><p>This time overlaps with:</p><ul>{conflicts.map(entry=><li key={entry.id}>{entry.title} at {entry.time} on {entry.day}</li>)}</ul><p>Choose a different time for this activity.</p></div>}<label>Notes (optional)<input name="note" maxLength={4000} defaultValue={draft.note??editing?.note}/></label><div className="actions">{mode==='log'&&editing?.actual===null&&editing.planned!==null&&<button type="button" onClick={e=>{const actual=e.currentTarget.form?.elements.namedItem('actual');if(actual instanceof HTMLInputElement)actual.value=String(editing.planned)}}>Completed as planned</button>}<button className="primary" disabled={busy}>{editing?'Save changes':mode==='plan'?'Add to day queue':'Save activity'}</button>{editing&&<button type="button" onClick={()=>{sessionStorage.removeItem(draftKey);clear()}}>Cancel</button>}</div></form></article>
 <article><div className="panel-head"><CheckCheck size={20}/><h2>Activity log</h2></div>{cards(daily.filter(r=>r.actual!==null))}
 {accountToday.map(entry=><div className="row" key={entry.id}><b>{entry.title}</b><span>{entry.actual} {entry.unit}</span><small>Account</small></div>)}
 {!accountToday.length&&!daily.some(r=>r.actual!==null)&&<p>No results recorded for this date.</p>}</article></div><div className="desk-side"><CoachInvite open={openCoach}/> {((nextGoal&&!daily.some(r=>r.actual===null))||latest)&&<section className="focus-strip">
 <div><small>{day===today?'Today':'Selected day'} &middot; {goals.length} learning {goals.length===1?'goal':'goals'}</small>
 {overdue.length?<><h3>{overdue.length} overdue</h3><button onClick={()=>navigate('Recovery planner')}>Review recovery options</button></>:daily.some(r=>r.actual===null)?<h3>Start with {daily.find(r=>r.actual===null)?.title}</h3>:nextGoal?<><h3>{nextGoal.steps[nextIndex].title}</h3><p>{remainingSteps(records,nextGoal)[nextIndex]} minutes left</p>{scheduled?<button onClick={()=>{date(scheduled.day);clear();setMode('plan')}}>View plan for {scheduled.day}</button>:<button onClick={()=>void queueGoal(nextGoal,nextIndex)}>Schedule next milestone</button>}</>:<><h3>{goals.length?'Ready for a new challenge?':'What would you like to learn?'}</h3><button onClick={()=>navigate('Learning goals')}>View goals</button></>}</div>
 {latest&&<div><small>Last assessment</small><h3>{latest.topic} &middot; {latest.grade.score}/{latest.grade.total}</h3><button onClick={()=>latest.grade.score<latest.grade.total?navigate('Review mistakes'):practice(latest.topic)}>{latest.grade.score<latest.grade.total?'Review mistakes':'Keep practicing'}</button></div>}
 </section>}
<WeeklyPulse records={displayRecords} day={day}/></div></div></>}
 <p className="feedback" role="status">{notice}</p></main></div>
}
