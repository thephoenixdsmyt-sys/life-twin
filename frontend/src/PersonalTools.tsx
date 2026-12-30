import { apiFetch } from './api'
import {useEffect,useState,type FormEvent} from 'react'
import {BookOpen,Code2,Moon,ArrowRight} from 'lucide-react'
import {remainingSteps, milestonePrefix, type LearningGoal} from './LearningGoals'
import {readAttempts} from './Learning'
import type {Entry} from './Journal'
import {availableMinutes,dailyCommitments} from './scheduling'

async function api(path:string,body?:object){
 const response=await apiFetch('/api/'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
 const data=await response.json()
 if(!response.ok)throw Error(typeof data.detail==='string'?data.detail:'Check the values you entered.')
 return data
}
function minutes(entry:Entry){
 return entry.unit==='hours'?(entry.actual??0)*60:entry.actual??0
}
export function TimeOverview({entries,day,records}:{entries:Entry[],day:string,records:Entry[]}){
 return <section className="time-overview" aria-label="Daily time overview">{([['Study',BookOpen],['Coding',Code2],['Sleep',Moon]] as const).map(([category,Icon])=>{
  const logged=entries.filter(r=>r.category===category&&r.actual!==null)
  const amount=logged.reduce((sum,r)=>sum+minutes(r),0)
  const display=category==='Sleep'?(amount/60).toLocaleString(undefined,{maximumFractionDigits:2})+' h':amount.toLocaleString()+' min'
  const series=Array.from({length:7},(_,i)=>records.filter(r=>r.day===isoOffset(day,i-6)&&r.category===category&&r.actual!==null).reduce((n,r)=>n+minutes(r),0))
  return <article key={category}><div className="metric"><div className="metric-label"><i><Icon size={18}/></i><span>{category} time</span></div><strong>{logged.length?display:'—'}</strong><small>{logged.length?logged.length+' recorded '+(logged.length===1?'entry':'entries'):'No entries yet'}</small></div><div className="mini-bars" aria-label={category+' last seven days'}>{series.map((v,i)=><i key={i} title={isoOffset(day,i-6)+' / '+v+' min'} style={{height:Math.max(4,100*v/Math.max(...series,1))+'%'}}/>)}</div></article>
 })}</section>
}
type Recovery={feasible:boolean,minutes?:number[],shortfall?:number}
type Forecast={days:number}
function BudgetMode(){
 return <label>How should the daily time budget work?<select name="budgetMode">
  <option value="total">Total time including existing commitments</option>
  <option value="additional">Additional free time after existing commitments</option>
 </select></label>
}
function ScheduleLoad({day,records,allocation}:{day:string,records:Entry[],allocation:number[]}){
 return <ul>{allocation.map((added,index)=>{
  const date=isoOffset(day,index),existing=dailyCommitments(records,date)
  return <li key={date}>{date} &middot; {Math.round(existing)} min already committed, {added} min new</li>
 })}</ul>
}
function isoOffset(day:string,count:number){
 const date=new Date(day+'T12:00:00Z');date.setUTCDate(date.getUTCDate()+count);return date.toISOString().slice(0,10)
}
export function Planning({mode,records,day,savePlan}:{mode:'recovery'|'simulation',records:Entry[],day:string,savePlan:(title:string,category:string,allocation:number[])=>Promise<void>}){
 const [category,setCategory]=useState('Study'),[recovery,setRecovery]=useState<Recovery|null>(null),[forecasts,setForecasts]=useState<Forecast[]>([]),[saved,setSaved]=useState(false),[planTitle,setPlanTitle]=useState(''),[planCategory,setPlanCategory]=useState('')
 const [error,setError]=useState(''),[busy,setBusy]=useState(false),[useEstimates,setUseEstimates]=useState(false)
 const [planSnapshot,setPlanSnapshot]=useState('')
 const [budgetPreview,setBudgetPreview]=useState<number[]>([])
 const [assumptions,setAssumptions]=useState<{work:number,baseline:number,proposed:number,sleep:number,rate:number}|null>(null)
 const history=records.filter(r=>r.day<=day&&r.day>=isoOffset(day,-13))
 const relevant=history.filter(r=>r.category===category&&r.actual!==null)
 const count=new Set(relevant.map(r=>r.day)).size
 const pace=count?relevant.reduce((sum,r)=>sum+minutes(r),0)/count:0
 const sleep=history.filter(r=>r.category==='Sleep'&&r.actual!==null)
 const planned=history.filter(r=>r.category===category&&r.planned!==null&&r.actual!==null)
 const completion=planned.length?planned.filter(r=>r.actual!>=r.planned!).length/planned.length:null
 const missingInputs=[
  ...(pace<=0?['a positive '+category.toLowerCase()+' duration']:[]),
  ...(!sleep.length?['a sleep entry']:[]),
  ...(completion===null?['a result for a planned '+category.toLowerCase()+' activity']:[]),
 ]
 const ready=mode==='recovery'||missingInputs.length===0||useEstimates
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault()
  if(!ready)return
  const fields=new FormData(event.currentTarget)
  const work=Number(fields.get('work')),days=Number(fields.get('days')),capacity=Number(fields.get('capacity'))
  setError('');setBusy(true);setSaved(false);setRecovery(null);setForecasts([])
  try {
   if(mode==='recovery'){
    const additional=fields.get('budgetMode')==='additional'
    const capacities=Array.from({length:days},(_,i)=>availableMinutes(records,isoOffset(day,i),capacity,additional))
    setBudgetPreview(capacities)
    const result=await api('plan',{minutes:work,capacities})
    setPlanSnapshot(JSON.stringify(records))
    setPlanTitle(String(fields.get('title')).trim()||category+' recovery')
    setPlanCategory(category);setRecovery(result);return
   }
   const baseline=Number(fields.get('pace')),meanSleep=Number(fields.get('sleep')),rate=Number(fields.get('completion'))/100
   const base={work,remaining_days:days,observed_days:14,mean_sleep:meanSleep,task_completion_rate:rate,velocity:baseline}
   setAssumptions({work,baseline,proposed:capacity,sleep:meanSleep,rate:rate*100})
   setForecasts(await Promise.all([api('forecast',base),api('forecast',{...base,velocity:capacity})]))
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 function invalidate(){setRecovery(null);setForecasts([]);setSaved(false);setError('');setBudgetPreview([])}
 return <article className="feature-panel"><h2>{mode==='recovery'?'Build a catch-up schedule':'Compare two daily routines'}</h2><p>{mode==='recovery'?'Enter the work left and the time you can set aside. Review the schedule before adding it to your queue.':'Compare your current pace with a proposed pace. The forecast uses models trained on synthetic student histories.'}</p>
 <form onSubmit={submit} onChange={invalidate}>
  <fieldset disabled={busy}>
   <label>Activity<select value={category} onChange={e=>setCategory(e.target.value)}><option>Study</option><option>Coding</option><option>Placement preparation</option></select></label>
   {mode==='recovery'&&<label>Goal or project<input name="title" maxLength={140} required placeholder="Finish the database assignment"/></label>}
   <div className="formpair"><label>Work remaining (minutes)<input name="work" type="number" min="1" max="100000" defaultValue="180" required/></label><label>Days available<input name="days" type="number" min="1" max="90" defaultValue="7" required/></label></div>
   {mode==='simulation'&&missingInputs.length>0&&<div>
    <p>To fill this forecast from your last 14 days, record {missingInputs.join(', ')} under My day. The capacity check above works with the time you have available.</p>
    <label><span><input type="checkbox" checked={useEstimates} onChange={e=>setUseEstimates(e.target.checked)}/> Enter my own estimates instead</span></label>
    </div>}
   {mode==='simulation'&&ready&&<div className="formpair" key={category}><label>Current pace (minutes/day)<input name="pace" type="number" step="any" min="1" max="1440" defaultValue={pace>0?Number(pace.toFixed(1)):undefined} required/></label><label>Sleep (hours/day)<input name="sleep" type="number" step="any" min="0" max="24" defaultValue={sleep.length?Number((sleep.reduce((n,r)=>n+minutes(r),0)/sleep.length/60).toFixed(2)):undefined} required/></label><label>Plans reached (%)<input name="completion" type="number" min="0" max="100" step="any" defaultValue={completion===null?undefined:Math.round(completion*100)} required/></label></div>}
   {mode==='recovery'&&<><BudgetMode/><p>Includes queued time and logged study, coding, focus and placement practice. Shared minutes count once.</p></>}
   <label>{mode==='recovery'?'Time available each day':'Proposed pace'} (minutes/day)<input name="capacity" type="number" min="1" max="1440" defaultValue="45" required/></label>
  </fieldset><button className="primary" disabled={busy||!ready}>{mode==='recovery'?'Generate schedule':'Compare forecasts'}<ArrowRight size={16}/></button>
 </form>
 {mode==='simulation'&&ready&&<p>Check that the inputs reflect your routine. Editable estimates are used to compare the scenarios.</p>}
 <p role="status">{busy?'Working…':error|| (saved?'Schedule added to your day queue.':'')}</p>
 {recovery&&!recovery.feasible&&<><p>You need {recovery.shortfall} more minutes after existing commitments. Increase the time available or choose a later deadline.</p><h3>Available time by date</h3><ul>{budgetPreview.map((minutes,index)=><li key={index}>{isoOffset(day,index)} &middot; {minutes} min free after {Math.round(dailyCommitments(records,isoOffset(day,index)))} min committed</li>)}</ul></>}
 {recovery?.minutes&&<><h3>Proposed schedule</h3><ScheduleLoad day={day} records={records} allocation={recovery.minutes}/><button className="primary" disabled={saved||busy} onClick={async()=>{if(planSnapshot!==JSON.stringify(records)){invalidate();setError('Your journal changed. Generate a fresh schedule.');return}setBusy(true);try{await savePlan(planTitle,planCategory,recovery.minutes!);setSaved(true)}catch{setError('Unable to save the schedule.')}finally{setBusy(false)}}}>{saved?'Schedule added':'Add schedule to queue'}</button></>}
 {forecasts.length>0&&assumptions&&<>
 <div className="time-overview">{forecasts.map((forecast,index)=><article key={index}><div>
 <h3>{index?'Proposed pace':'Current pace'}</h3><strong>About {Math.max(1,Math.round(forecast.days))} days</strong>
 <small>{index?assumptions.proposed:assumptions.baseline} min per day</small></div></article>)}</div>
 <p>The comparison uses {assumptions.work} minutes of remaining work, {assumptions.sleep} hours of sleep per day and {Math.round(assumptions.rate)}% of plans reached. Only the daily pace changes. Completion time is an experimental estimate from synthetic training histories.</p>
 </>}
 </article>
}
type Target={role:string,skill:string,target_score_0_100:string}
export function GoalRecovery({day,goals,initial,records,save}:{day:string,goals:LearningGoal[],initial:string,records:Entry[],save:(schedule:Entry[],replacedIds:string[])=>Promise<void>}){
 const [selected,select]=useState(initial||goals[0]?.id||'')
 const goal=goals.find(g=>g.id===selected)
 const [schedule,preview]=useState<Entry[]>([])
 const [snapshot,setSnapshot]=useState<Entry[]|null>(null)
 const [allocation,setAllocation]=useState<number[]>([])
 const [offered,setOffered]=useState<number[]>([])
 const [busy,wait]=useState(false),[status,report]=useState('')
 const overdue=goal?records.filter(entry=>entry.id.startsWith(goal.id+'/')&&entry.day<day&&entry.actual===null):[]
 const remaining=goal?remainingSteps(records.filter(entry=>!overdue.includes(entry)),goal,true).map(Math.ceil):[]
 const work=remaining.reduce((sum,n)=>sum+n,0)
 async function generate(event:FormEvent<HTMLFormElement>){
  event.preventDefault()
  if(!goal||!work)return
  const input=new FormData(event.currentTarget)
  const budget=Number(input.get('capacity'))
  const additional=input.get('budgetMode')==='additional'
  const dates=Array.from({length:Number(input.get('days'))},(_,i)=>isoOffset(day,i)).filter(date=>!goal.deadline||date<=goal.deadline)
  if(!dates.length){report('This deadline has passed. Revise your goal to choose a later date.');return}
  const capacities=dates.map(date=>{
   if(goal.weekdays_only&&[0,6].includes(new Date(date+'T12:00:00').getDay()))return 0
   const goalRecords=records.filter(entry=>entry.id.startsWith(goal.id+'/'))
   const goalCapacity=availableMinutes(goalRecords,date,goal.session_minutes??1440,false)
   return Math.min(goalCapacity,availableMinutes(records,date,budget,additional))
  })
  setOffered(capacities)
  wait(true);preview([]);report('')
  try{
   const plan:Recovery=await api('plan',{minutes:work,capacities})
   if(!plan.feasible){report(`You need ${plan.shortfall} more minutes after existing plans. Allow more days or adjust your available time.`);return}
   const result:Entry[]=[]
   const outstanding=[...remaining]
   for(const [dateIndex,capacity] of plan.minutes!.entries()){
    let available=capacity
    for(let stepIndex=0;stepIndex<outstanding.length&&available>0;stepIndex++){
     const planned=Math.min(outstanding[stepIndex],available)
     if(!planned)continue
     result.push({id:`${milestonePrefix(goal,stepIndex)}/recovery-${crypto.randomUUID()}`,day:dates[dateIndex],title:goal.steps[stepIndex].title,category:'Study',unit:'minutes',planned,actual:null,note:goal.title})
     outstanding[stepIndex]-=planned;available-=planned
    }
   }
   setSnapshot(records);setAllocation(plan.minutes!);preview(result)
  }catch(error){report((error as Error).message)}finally{wait(false)}
 }
 return <article className="feature-panel"><h2>Recover a learning goal</h2>
 {!goal?<p>Save a learning roadmap to plan its remaining milestones.</p>:<>
 <form onSubmit={generate} onChange={()=>{preview([]);report('');setOffered([])}}>
 <fieldset disabled={busy}><label>Learning goal<select value={selected} onChange={e=>select(e.target.value)}>{goals.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
 <p>{work} minutes still need scheduling. Upcoming queued work is included when calculating free time.</p>
 {overdue.length>0&&<p>This preview replaces {overdue.length} overdue {overdue.length===1?'session':'sessions'} with new practice dates.</p>}
 {goal.deadline&&<p>Goal deadline {goal.deadline}. Dates after this have no capacity. Revise the goal to extend it.</p>}<label>Calendar days starting {day}<input name="days" type="number" min="1" max="90" required defaultValue="14"/></label>
 <BudgetMode/><label key={goal.id}>Daily practice budget (minutes)<input name="capacity" type="number" min="1" max={1440} required defaultValue={goal.session_minutes??60}/></label><p>The goal limit of {goal.session_minutes??1440} minutes per day still applies.</p>
 </fieldset><button className="primary" disabled={busy||work===0}>Preview goal schedule</button></form>
 {schedule.length>0&&<><h3>Proposed practice sessions</h3><ScheduleLoad day={day} records={records} allocation={allocation}/>{schedule.map(entry=><p key={entry.id}>{entry.day} &middot; {entry.title} &middot; {entry.planned} min</p>)}
 <button className="primary" disabled={busy} onClick={async()=>{
  if(snapshot!==records&&JSON.stringify(snapshot)!==JSON.stringify(records)){preview([]);report('Your journal changed. Generate a fresh schedule.');return}
  wait(true);try{await save(schedule,overdue.map(entry=>entry.id));preview([]);report('Goal schedule added to your day queue.')}catch{report('Unable to save the schedule.')}finally{wait(false)}
 }}>Save goal schedule</button></>}
 {schedule.length===0&&offered.length>0&&status.startsWith('You need')&&<><h3>Available time by date</h3><ul>{offered.map((minutes,index)=><li key={index}>{isoOffset(day,index)} &middot; {minutes} min free after {Math.round(dailyCommitments(records,isoOffset(day,index)))} min committed</li>)}</ul></>}
 <p role="status">{status}</p></>}</article>
}
export function CapacityComparison({day,records}:{day:string,records:Entry[]}){
 const [result,setResult]=useState<{days:number,fit:boolean,shortfall:number,capacity:number}|null>(null)
 return <article className="feature-panel"><h2>Check whether the work fits</h2>
 <form onChange={()=>setResult(null)} onSubmit={event=>{
  event.preventDefault()
  const fields=new FormData(event.currentTarget)
  const work=Number(fields.get('work')),days=Number(fields.get('days')),daily=Number(fields.get('daily'))
  let capacity=0,needed=0
  for(let i=0;i<days;i++){
   if(capacity<work)needed++
   capacity+=availableMinutes(records,isoOffset(day,i),daily,fields.get('budgetMode')==='additional')
  }
  setResult({days:needed,fit:capacity>=work,shortfall:Math.max(0,work-capacity),capacity})
 }}>
 <label>Work remaining (minutes)<input name="work" type="number" min="1" required/></label>
 <label>Practice days available<input name="days" type="number" max="365" min="1" required/></label>
 <label>Minutes you can practice each day<input name="daily" type="number" min="1" max="1440" required/></label>
 <BudgetMode/><p>Starting {day}, using the same commitments as recovery.</p><button className="primary">Check capacity</button></form>
 {result&&<p role="status">{result.fit?`Your work fits in ${result.days} practice day${result.days===1?'':'s'}.`:`You need ${result.shortfall} more minutes.`} Available time is {result.capacity} minutes.</p>}
 </article>
}
export function PersonalSkills({practice,goals,records}:{practice:(topic:string)=>void,goals:LearningGoal[],records:Entry[]}){
 const attempts=readAttempts()
 const [targets,setTargets]=useState<Target[]>([]),[role,setRole]=useState(''),[error,setError]=useState('')
 const [levels,setLevels]=useState<Record<string,string>>(()=>{try{return JSON.parse(localStorage.getItem('life-twin-skill-assessments')||'{}')}catch{return {}}})
 useEffect(()=>{api('career-targets').then((data:Target[])=>{setTargets(data);setRole(data.find(t=>t.role===localStorage.getItem('life-twin-role'))?.role||data[0]?.role||'')}).catch(e=>setError(e.message))},[])
 const visible=targets.filter(t=>t.role===role)
 return <article className="feature-panel"><h2>Assess your skills for a role</h2><p>Rate yourself from 0 to 100. The targets are reference scores for practice planning.</p><details><summary>Self-rating guide</summary><ul><li>0-24: You are new to the skill or follow step-by-step examples.</li><li>25-49: You complete simple exercises with reference material.</li><li>50-74: You solve familiar problems independently and explain your choices.</li><li>75-100: You handle unfamiliar tasks, find problems, and justify trade-offs.</li></ul></details>
 {goals.length>0&&<h3>Learning evidence</h3>}
 {goals.map(g=>{
 const done=g.steps.filter((step,index)=>!step.archived&&remainingSteps(records,g)[index]===0)
 const results=attempts.filter(a=>a.goalId?a.goalId===g.id:a.topic===(g.quiz_topic||g.title)).slice(0,3)
 const missed=results[0]?.grade.results.find(r=>!r.correct)
 return <section key={g.id}><b>{g.title}</b><p>{done.length} milestones finished by time &middot; {done.filter(s=>s.kind==='project').length} project sessions finished</p>
 <p>{results.length?'Recent scores (latest first) '+results.map(a=>a.grade.score+'/'+a.grade.total).join(', '):'Take a quiz to check your understanding.'}</p>
 {missed&&<p>Review this concept before moving on. {missed.explanation}</p>}</section>})}
 <h3>Practice results</h3><div className="practice-grid">{(['Programming','Python','Java','Aptitude']).map(topic=>{const latest=attempts.find(item=>item.topic===topic);return <div className="row" key={topic}><span>{topic} - {latest?`${latest.grade.score}/${latest.grade.total} in latest quiz`:'No attempts'}</span><button onClick={()=>practice(topic)}>Practice {topic}</button></div>})}</div><label>Career role<select value={role} onChange={e=>{localStorage.setItem('life-twin-role',e.target.value);setRole(e.target.value)}}>{[...new Set(targets.map(t=>t.role))].map(r=><option key={r}>{r}</option>)}</select></label><p role="status">{error}</p>
 {visible.map(t=>{const score=levels[t.skill]??'',gap=score===''?null:Math.max(0,Number(t.target_score_0_100)-Number(score))
 const evidence=attempts.filter(a=>a.topic.toLowerCase().split(/\W+/).includes(t.skill.toLowerCase())||a.topic.toLowerCase()===t.skill.toLowerCase()).slice(0,3)
 const total=evidence.reduce((n,a)=>n+a.grade.total,0)
 const measured=total?Math.round(100*evidence.reduce((n,a)=>n+a.grade.score,0)/total):null
 return <div className="row skill-row" key={t.skill}>{measured!==null&&<div>Quiz accuracy {measured}% across {total} answers. {measured<Number(t.target_score_0_100)?'Review missed questions.':'Try a harder assessment.'}</div>}<button onClick={()=>practice(t.skill)}>Assess {t.skill}</button><label>{t.skill}<input type="number" min="0" max="100" value={score} onChange={e=>{const v=e.target.value;if(v!==''&&(Number(v)<0||Number(v)>100))return;const next={...levels,[t.skill]:v};setLevels(next);localStorage.setItem('life-twin-skill-assessments',JSON.stringify(next))}}/></label><span>Role target {t.target_score_0_100}</span><strong>{gap===null?'Unassessed':gap===0?'Target met':gap+' points to target'}</strong></div>})}</article>
}
