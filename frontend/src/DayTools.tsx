import {Timer,CalendarRange,ChartNoAxesCombined} from 'lucide-react'
import {useEffect,useState} from 'react'
import {offset,type Entry} from './Journal'
import {dueCards,readAttempts} from './Learning'
import type {LearningGoal} from './LearningGoals'
import {remainingSteps} from './LearningGoals'

type Timer={minutes:number,left:number,end:number}
const initial={minutes:25,left:1500,end:0}
export function FocusTimer({log}:{log:(minutes:number)=>Promise<void>}){
 const [timer,set]=useState<Timer>(()=>JSON.parse(localStorage.getItem('study-clock')||'null')||initial)
 const [now,tick]=useState(Date.now)
 const [status,say]=useState('')
 const [busy,wait]=useState(false)
 useEffect(()=>{
  localStorage.setItem('study-clock',JSON.stringify(timer))
  if(!timer.end)return
  const id=setInterval(()=>tick(Date.now()),500)
  return()=>clearInterval(id)
 },[timer])
 const left=timer.end?Math.max(0,Math.ceil((timer.end-now)/1000)):timer.left
 return <details className="study-tool"><summary><Timer size={18}/>Focus timer · {Math.floor(left/60)}:{String(left%60).padStart(2,'0')}{!left?' · Finished':''}</summary>
 <label>Focus minutes<input type="number" min={1} max={180} disabled={!!timer.end} value={timer.minutes||''} onChange={e=>{const n=Math.min(180,Math.max(0,Math.floor(+e.target.value)));set({minutes:n,left:n*60,end:0})}}/></label>
 <div className="actions">{left>0?<button onClick={()=>{say('');tick(Date.now());set({...timer,left,end:timer.end?0:Date.now()+left*1000})}}>{timer.end?'Pause':'Start focus'}</button>:timer.minutes>0&&<button disabled={busy} onClick={async()=>{wait(true);try{await log(timer.minutes);set(initial);say('Session logged for today.')}catch{say('Unable to log. Check available time today.')}finally{wait(false)}}}>Log finished session</button>}
 <button disabled={busy} onClick={()=>{say('');set(initial)}}>Reset timer</button></div><p role="status">{status}</p></details>
}

export function Week({day,records,select,move}:{day:string,records:Entry[],select:(d:string)=>void,move:(r:Entry,date:string)=>void}){
 const [week,set]=useState(0)
 const [moving,pick]=useState('')
 return <details className="study-tool"><summary><CalendarRange size={18}/>Weekly calendar</summary>
 <div className="actions"><button onClick={()=>set(week-1)}>Previous week</button><button onClick={()=>set(week+1)}>Next week</button></div>
 <p>Drag a plan onto a day or select a plan and choose a new date.</p>
 <div className="calendar-grid">{Array.from({length:7},(_,i)=>{
 const d=offset(day,week*7+i)
 const items=records.filter(r=>r.day===d)
 function drop(id:string){
  const r=records.find(r=>r.id===id&&r.actual===null)
  if(r&&r.day!==d)move(r,d)
  pick('')
 }
 return <section key={d} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();drop(e.dataTransfer.getData('text/plain'))}}>
 <button onClick={()=>moving?drop(moving):select(d)}>{moving?'Move to ':''}{new Date(d+'T12:00:00').toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})}</button>
 {items.map(r=>r.actual===null?<button key={r.id} draggable aria-pressed={moving===r.id} onDragStart={e=>e.dataTransfer.setData('text/plain',r.id)} onClick={()=>pick(moving===r.id?'':r.id)}>{r.time} {r.title}</button>:<small key={r.id}>Done · {r.title}</small>)}</section>
 })}</div></details>
}

export function StudySummary({records,goals,day,practice}:{records:Entry[],goals:LearningGoal[],day:string,practice:()=>void}){
 const learned=records.filter(r=>r.day<=day&&['Coding','Study','Focus session','Placement preparation'].includes(r.category)&&(r.actual??0)>0)
 const dates=new Set(learned.map(r=>r.day))
 let streak=0
 while(dates.has(offset(day,-streak)))streak++
 const week=learned.filter(r=>r.day>=offset(day,-6))
 const quizzes=readAttempts().filter(a=>{const date=new Date(a.date);return date>=new Date(offset(day,-6)+'T00:00:00')&&date<new Date(offset(day,1)+'T00:00:00')})
 const due=goals.filter(g=>g.deadline&&g.deadline<=offset(day,3)&&remainingSteps(records,g).some(n=>n>0))
 const cards=dueCards().length
 return <section className="week-summary">
 {due.map(g=><p key={g.id}>{g.title} · {g.deadline!<day?'Overdue':'Due'} {g.deadline}</p>)}
 {!!cards&&<button onClick={practice}>{cards} flashcards due for review</button>}
 <details><summary><ChartNoAxesCombined size={18}/>Weekly report · {streak}-day streak</summary>
 <p>{offset(day,-6)} through {day}</p>
 <p>{new Set(week.map(r=>r.day)).size} active days · {week.reduce((s,r)=>s+(r.actual||0)-(r.sharedMinutes||0),0)} learning minutes · {quizzes.length} quizzes</p>
 {quizzes.length>0&&<p>{quizzes.reduce((n,a)=>n+a.grade.score,0)} correct out of {quizzes.reduce((n,a)=>n+a.grade.total,0)} questions</p>}
 <p>{cards?'Revisit missed questions before the next lesson.':week.length?'Keep the routine going by scheduling your next session.':'Start with one short practice session and record the result.'}</p></details></section>
}
