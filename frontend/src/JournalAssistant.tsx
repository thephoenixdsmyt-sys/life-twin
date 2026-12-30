import { apiFetch } from './api'
import {useEffect,useMemo,useState} from 'react'
import {ArrowUpRight,ArrowUp,Sparkles,RotateCcw,Copy,MessageCircle,CalendarRange} from 'lucide-react'
import Markdown from 'react-markdown'
import {roadmapText,goalRevision,type GoalDraft,type GoalStep,type LearningGoal} from './LearningGoals'
import {offset,type Entry} from './Journal'
import {occupiedMinutes} from './scheduling'

export function sevenDays(day:string){
 return Array.from({length:7},(_,i)=>{const d=new Date(day+'T12:00:00');d.setDate(d.getDate()-6+i);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')})
}
export function WeeklyPulse({records,day}:{records:Entry[],day:string}){
 const [metric,choose]=useState('Activities')
 const series=sevenDays(day).map(date=>{
  const measured=records.filter(r=>r.day===date&&r.actual!==null&&(metric==='Activities'||r.category===metric))
  return {date,logged:metric==='Activities'?measured.length:measured.length?measured.reduce((n,r)=>n+r.actual!,0):null}
 })
 const max=Math.max(1,...series.map(d=>d.logged??0))
 return <article className="pulse"><div className="panel-head"><CalendarRange size={19}/><h2>Weekly rhythm</h2></div><label>Metric<select value={metric} onChange={e=>choose(e.target.value)}>{['Activities','Study','Coding','Sleep'].map(m=><option key={m}>{m}</option>)}</select></label><p>{metric==='Activities'?'Activities recorded per day':metric==='Sleep'?'Sleep hours per day':metric+' minutes per day'}</p><div className="pulse-bars">{series.map(v=><div key={v.date} title={v.date+' · '+v.logged+' logged'}><small>{v.logged??"?"}</small><div className="barwell"><i style={{height:((v.logged??0)/max*100)+'%'}}/></div><span>{new Date(v.date+'T12:00:00').toLocaleDateString(undefined,{weekday:'narrow'})}</span></div>)}</div></article>
}
export const questions=['Review my week','Help me plan tomorrow','Give me a beginner Python roadmap']
export function CoachInvite({open}:{open:(question:string)=>void}){
 return <article className="coach-invite"><div className="panel-head"><span className="orb"><Sparkles size={21}/></span><h2>AI coach</h2></div><p>Get a personal roadmap or find time for your next study session.</p>{[...questions.slice(0,2),"Plan with the coach"].map(q=><button key={q} onClick={()=>open(q==="Plan with the coach"?"Help me create a learning roadmap for ":q)}>{q}<ArrowUpRight size={17}/></button>)}</article>
}
type Message={role:'user'|'assistant',content:string,goal?:GoalDraft|null,revision?:boolean,roadmap_unavailable?:boolean,savedGoalId?:string,targetGoalId?:string,context?:boolean}
function GoalPreview({day,goal,revision,existing,records,save}:{day:string,goal:GoalDraft,revision:boolean,existing?:LearningGoal,records:Entry[],save:(goal:GoalDraft,update:boolean,keepSchedule:boolean)=>Promise<void>}){
 const [minutes,setMinutes]=useState(goal.session_minutes??25),[weekdays,setWeekdays]=useState(goal.weekdays_only??false)
 const [steps,setSteps]=useState(goal.steps.map((step,index)=>({...step,key:index})))
 const [nextKey,setNextKey]=useState(goal.steps.length)
 const [keepSchedule,setKeepSchedule]=useState(false),[saving,setSaving]=useState(false)
 const [review,setReview]=useState(false)
 const [deadline,due]=useState(goal.deadline||'')
 const updated={...goal,deadline:deadline||null,steps:steps.map(({key,...step})=>({...step,title:step.title.trim()})),session_minutes:minutes,weekdays_only:weekdays}
 const total=steps.reduce((sum,s)=>sum+s.minutes,0)
 let capacity=0
 for(let i=0;deadline&&i<3660&&capacity<2880;i++){
  const date=offset(day,i)
  if(date>deadline)break
  if(weekdays&&[0,6].includes(new Date(date+'T12:00:00').getDay()))continue
  capacity+=Math.max(0,Math.min(minutes,Math.floor(1440-occupiedMinutes(records,date))))
 }
 const tooLong=!!deadline&&total>capacity
 function fit(){
  let left=capacity
  setSteps(steps.map((step,i)=>{
   const minutes=Math.min(left-(steps.length-i-1),Math.max(1,i===steps.length-1?left:Math.floor(step.minutes*capacity/total)))
   left-=minutes
   return {...step,minutes}
  }))
 }
 const changes=review&&existing?goalRevision(existing,updated,records,keepSchedule):null
 function modify(key:number,changes:Partial<GoalStep>){
  setSteps(current=>current.map(step=>step.key===key?{...step,...changes}:step))
 }
 async function submit(update:boolean){
  if(tooLong)return
  if(update&&!review){setReview(true);return}
  setSaving(true)
  try{await save({...updated,roadmap:roadmapText(updated)},update,keepSchedule)}finally{setSaving(false)}
 }
 return <div className="goal-offer"><h3>{goal.title}</h3>
 <form onChange={()=>setReview(false)} onSubmit={event=>{event.preventDefault();void submit((event.nativeEvent as SubmitEvent).submitter?.getAttribute('value')==='update')}}>
 <label>Finish by (optional)<input type="date" min={day} value={deadline} onChange={e=>due(e.target.value)}/></label>
 <p>{total} minutes planned{deadline&&<> from {day} &middot; {capacity} minutes available through {deadline}</>}</p>
 {tooLong&&<div role="alert">Over budget by {total-capacity} minutes. Reduce the scope or extend the deadline.
 {capacity>=steps.length&&<button type="button" onClick={fit}>Shorten sessions to fit</button>}</div>}
 <ol>{steps.map((step,index)=><li key={step.key}>
  <b>{step.kind==='project'?'Project':'Milestone'} {index+1}</b>{step.details&&<p>{step.details}</p>}
  <div className="formpair"><label>Milestone {index+1} name<input required pattern=".*\S.*" maxLength={120} value={step.title} onChange={event=>modify(step.key,{title:event.target.value})}/></label>
  <label>Milestone {index+1} minutes<input type="number" required min={1} max={180} value={step.minutes||''} onChange={event=>modify(step.key,{minutes:Number(event.target.value)})}/></label></div>
  <button type="button" disabled={steps.length<=1} onClick={()=>setSteps(steps.filter(item=>item.key!==step.key))}>Remove milestone {index+1}</button>
 </li>)}</ol>
 <button type="button" disabled={steps.length>=16} onClick={()=>{setSteps([...steps,{key:nextKey,title:'',minutes:25,kind:'stage'}]);setNextKey(nextKey+1)}}>Add milestone</button>
 <label>Maximum practice minutes per day<input type="number" required min={1} max={180} value={minutes||''} onChange={e=>setMinutes(Number(e.target.value))}/></label>
 <label><span><input type="checkbox" checked={weekdays} onChange={e=>setWeekdays(e.target.checked)}/> Weekdays only</span></label>
 {revision&&existing&&<>
  <p>Updating {existing.title} preserves logged practice. Upcoming sessions are replaced by default.</p>
  <label><span><input type="checkbox" checked={keepSchedule} onChange={e=>setKeepSchedule(e.target.checked)}/> Keep existing queued sessions</span></label>
  {changes&&<section aria-label="Goal revision preview">
   <h4>Goal revision preview</h4>
   <p>{changes.steps.filter(step=>!step.archived).length} active milestones after updating. Prior practice stays in your journal.</p>
   <p>{changes.removedSessions.length} queued sessions removed. {changes.keptSessions.length} queued sessions kept.</p>
   {changes.removedSessions.length>0&&<details><summary>Sessions to remove</summary><ul>{changes.removedSessions.map(session=><li key={session.id}>{session.day} &middot; {session.title}</li>)}</ul></details>}
   <h5>Milestones after updating</h5><ol>{changes.steps.map((step,index)=><li key={index}>{step.title}{step.archived?' (prior practice)':''}</li>)}</ol>
  </section>}
  <button className="primary" value="update" disabled={saving||tooLong}>{review?'Confirm goal update':'Update goal'}</button>
 </>}
 <button className="primary" value="new" disabled={saving||tooLong}>{revision?'Save as new goal':'Make this my goal'} <ArrowUpRight size={16}/></button>
 </form></div>
}
type Total={category:string,unit:string,planned_total:number|null,recorded_total:number|null,plans:number,results:number,pending:number}
type Chat={id:string,messages:Message[],draft:string}
const newChat=():Chat=>({id:crypto.randomUUID(),messages:[],draft:''})
function readChats():Chat[]{
 try{return JSON.parse(localStorage.getItem('life-twin-chats')||'[]')}catch{return []}
}
export function JournalCoach({records,day,initial,goals,revisionRequest,saveGoal}:{records:Entry[],day:string,initial:string,goals:LearningGoal[],revisionRequest?:{goal:LearningGoal,requestId:string},saveGoal:(goal:GoalDraft,id?:string,keepSchedule?:boolean)=>Promise<string>}){
 const [chats,setChats]=useState(readChats)
 const [chatId,selectChat]=useState(()=>localStorage.getItem('chat-memory')==='off'?crypto.randomUUID():chats[0]?.id??crypto.randomUUID())
 const [search,searchFor]=useState('')
 const [remember,rememberChats]=useState(localStorage.getItem('chat-memory')!=='off')
 const [draft,write]=useState(localStorage.getItem('chat-memory')==='off'?initial:chats[0]?.draft||initial),[messages,list]=useState<Message[]>(localStorage.getItem('chat-memory')==='off'?[]:chats[0]?.messages||[]),[busy,wait]=useState(false),[error,say]=useState(''),[config,status]=useState<{configured:boolean,model:string}|null>(null),[copied,copyStatus]=useState(false)
 function switchTo(chat:Chat){
  selectChat(chat.id);list(chat.messages);write(chat.draft);say('');copyStatus(false)
 }
 useEffect(()=>{
  if(!remember)return
  setChats(previous=>{
   const rest=previous.filter(c=>c.id!==chatId)
   return messages.length||draft?[{id:chatId,messages,draft},...rest]:rest
  })
 },[messages,draft,chatId,remember])
 useEffect(()=>{
  try{localStorage.setItem('life-twin-chats',JSON.stringify(chats))}catch{say('Storage full. This conversation could not be saved.')}
 },[chats])
 const totals=useMemo(()=>{const days=new Set(sevenDays(day)),map=new Map<string,Total>();for(const r of records){if(!days.has(r.day))continue;const key=JSON.stringify([r.category,r.unit]);const t=map.get(key)||{category:r.category,unit:r.unit,planned_total:null,recorded_total:null,plans:0,results:0,pending:0};if(r.planned!==null){t.plans++;t.planned_total=(t.planned_total??0)+r.planned}if(r.actual!==null){t.results++;t.recorded_total=(t.recorded_total??0)+r.actual}else t.pending++;map.set(key,t)}return [...map.values()]},[records,day])
 useEffect(()=>{if(initial)write(initial)},[initial])
 useEffect(()=>{
  if(!revisionRequest)return
  selectChat(crypto.randomUUID())
  const goal=revisionRequest.goal
  list([{role:'assistant',content:roadmapText(goal),goal,savedGoalId:goal.id,context:true}])
  write('Help me revise this roadmap.')
  say('')
 },[revisionRequest])
 useEffect(()=>{apiFetch('/api/journal/coach/status').then(async r=>{if(!r.ok)throw Error();status(await r.json())}).catch(()=>say('Unable to reach the coach service.'))},[])
 async function send(next:Message[]){wait(true);say('');copyStatus(false)
 const previousGoal=[...next].reverse().find(message=>message.goal)
 const previousDraft=previousGoal?.goal
 const revisionContext=previousDraft?{
  deadline:previousDraft.deadline,title:previousDraft.title,session_minutes:previousDraft.session_minutes,
  weekdays_only:previousDraft.weekdays_only??false,quiz_topic:previousDraft.quiz_topic
 }:undefined
 try{const r=await apiFetch('/api/journal/coach',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({through:day,days:7,categories:import.meta.env.VITE_COACH_URL?[]:totals,has_roadmap:!!previousDraft,revision_context:import.meta.env.VITE_COACH_URL?null:revisionContext,messages:next.slice(-12).map(({role,content,goal})=>({role,content:(goal?roadmapText(goal):content).slice(0,5000)}))})});const data=await r.json();if(!r.ok)throw Error(typeof data.detail==='string'?data.detail:'Unable to send this question.')
 const targetGoalId=data.revision?previousGoal?.savedGoalId??previousGoal?.targetGoalId:undefined
 list([...next,{...data,targetGoalId}]);write('')}catch(e){say((e as Error).message)}finally{wait(false)}}
 return <section className="coach-room"><article className="conversation"><div className="panel-head"><Sparkles/><h2>Your journal coach</h2></div><small>{config?.configured?'Connected to NVIDIA':config?'Coach unavailable':'Checking coach availability'}</small>{!messages.length&&<div className="starter"><MessageCircle size={32}/><h3>What would you like to work on?</h3><div className="suggestions">{questions.map(q=><button key={q} onClick={()=>write(q)}>{q}<ArrowUpRight size={15}/></button>)}</div></div>}{messages.map((m,i)=><section className={'bubble '+m.role} key={chatId+'-'+i+'-'+m.content.slice(0,60)}><small>{m.role==='user'?'You':'Life Twin coach'}</small>{!m.goal&&<Markdown skipHtml components={{img:()=>null,a:({children})=><span>{children}</span>}}>{m.content}</Markdown>}
 {m.roadmap_unavailable&&<p>The coach could not prepare a complete, saveable milestone list. Try regenerating the roadmap.</p>}
 {m.context&&<p>Revising saved goal <strong>{m.goal?.title}</strong>. Sending a question shares this roadmap with NVIDIA.</p>}
 {m.goal&&!m.context&&<GoalPreview day={day} goal={m.goal} revision={m.revision??false} existing={goals.find(goal=>goal.id===(m.savedGoalId??m.targetGoalId))} records={records} save={async (goal,update,keepSchedule)=>{
  try{const id=await saveGoal(goal,update?m.savedGoalId??m.targetGoalId:undefined,keepSchedule);list(current=>current.map((message,index)=>index===i?{...message,goal,savedGoalId:id}:message))}catch{say('Unable to save this goal in this browser.')}
 }}/>}</section>)}
 <form onSubmit={e=>{e.preventDefault();if(draft.trim())send([...messages,{role:'user',content:draft.trim()}])}}><label>Your question<textarea value={draft} maxLength={5000} rows={3} onChange={e=>write(e.target.value)} placeholder="Give me a beginner Python roadmap"/></label><button className="primary" disabled={busy||!draft.trim()||!config?.configured}>Ask AI coach <ArrowUp size={16}/></button></form>
 <p role="status">{busy?'Nemotron is reviewing your question…':error|| (config&&!config.configured?'NVIDIA coaching requires server configuration.':'')}</p>{messages.some(message=>!message.context)&&<div className="actions"><button disabled={busy} onClick={()=>send(messages.slice(0,-1))}><RotateCcw size={14}/>Regenerate</button><button onClick={()=>navigator.clipboard.writeText(messages.at(-1)!.goal?roadmapText(messages.at(-1)!.goal!):messages.at(-1)!.content).then(()=>copyStatus(true),()=>say('Clipboard unavailable.'))}><Copy size={14}/>{copied?'Copied':'Copy'}</button><button disabled={busy} onClick={()=>switchTo(newChat())}>New conversation</button></div>}</article><article className="context"><h2>Conversation history</h2>
 <label><span><input type="checkbox" checked={remember} onChange={e=>{rememberChats(e.target.checked);localStorage.setItem('chat-memory',e.target.checked?'on':'off');if(!e.target.checked)switchTo(newChat())}}/> Save chats on this device</span></label>
 <label>Search chats<input type="search" value={search} onChange={e=>searchFor(e.target.value)}/></label>
 {chats.filter(c=>(c.draft+c.messages.map(m=>m.content).join(' ')).toLowerCase().includes(search.toLowerCase())).map(c=><div className="row" key={c.id}>
 <button disabled={busy||c.id===chatId} onClick={()=>switchTo(c)}>{(c.messages.find(m=>m.role==='user')?.content||c.draft||'Goal revision').slice(0,65)}</button>
 <button disabled={busy} onClick={()=>{if(!confirm('Delete this conversation from this browser?'))return;setChats(chats.filter(x=>x.id!==c.id));if(chatId===c.id)switchTo(newChat())}}>Delete chat</button></div>)}
 <h2>Journal context</h2><p>{import.meta.env.VITE_COACH_URL?'Sign in under Account to use the hosted coach. Sending shares your question and current conversation with NVIDIA.':'Sending shares your question, current conversation and seven-day category totals with NVIDIA. Titles and notes stay in this browser.'}</p><p>{sevenDays(day)[0]} — {day}</p>{totals.length?totals.map(t=><div className="row" key={t.category+t.unit}><b>{t.category}</b><span>{t.results} logged · {t.pending} pending</span></div>):<p>No journal entries for these dates. You can ask about any topic.</p>}</article></section>
}
