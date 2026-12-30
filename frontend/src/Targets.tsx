import {useState,type FormEvent} from 'react'
import {offset,type Entry} from './Journal'
import {remainingSteps,type LearningGoal} from './LearningGoals'

const categories=['Exercise','Reading','Water','Sleep','Coding','Study','Placement preparation','Assignments','Focus session','Custom']
type Target={id:string,title:string,category:string,area:string,start:string,count:number,weekly:boolean,deadline:string}
type Props={records:Entry[],day:string,goals:LearningGoal[],manage?:boolean}
const key='life-twin-targets'
function daysBetween(start:string,end:string){
 return (Date.parse(end)-Date.parse(start))/86400000
}
function estimate(left:number,elapsed:number,done:number,day:string,deadline:string){
 if(!left)return 'Target reached'
 if(!done)return 'Record progress to estimate a finish date.'
 const days=Math.ceil(left*elapsed/done)
 if(days>3650)return 'At this pace, more than 10 years remain.'
 const finish=offset(day,days)
 return 'Estimated finish '+finish+(deadline?(finish>deadline?' · After deadline':' · Within deadline'):'')
}
export function Targets({records,day,goals,manage=false}:Props){
 const [targets,setTargets]=useState<Target[]>(()=>JSON.parse(localStorage.getItem(key)||'[]'))
 const [editing,edit]=useState<Target>()
 const [error,report]=useState('')
 function store(next:Target[]){
  try{
   localStorage.setItem(key,JSON.stringify(next))
   setTargets(next)
   edit(undefined)
   report('')
   return true
  }catch{report('Could not save this goal. Check browser storage.');return false}
 }
 function save(event:FormEvent<HTMLFormElement>){
  event.preventDefault()
  const form=event.currentTarget
  const data=new FormData(form)
  const title=String(data.get('title')).trim()
  if(!title)return
  const target={id:editing?.id||crypto.randomUUID(),title,category:String(data.get('category')),
   area:String(data.get('area')),start:String(data.get('start')),count:Number(data.get('count')),
   weekly:data.get('period')==='weekly',deadline:String(data.get('deadline'))}
  if(target.deadline&&target.deadline<target.start){report('Choose a deadline on or after the start date.');return}
  if(store([...targets.filter(t=>t.id!==target.id),target]))form.reset()
 }
 if(!manage&&!targets.length&&!goals.length)return null
 return <article className="targets">
 <h2>{manage?'Personal and career goals':'Goal outlook'}</h2>
 {manage&&<details open={!!editing}><summary>{editing?'Edit target':'Add a personal or career goal'}</summary>
 <form key={editing?.id||'new'} onSubmit={save}>
 <label>Goal name<input name="title" required pattern=".*\S.*" maxLength={120} defaultValue={editing?.title} placeholder="Exercise three times a week"/></label>
 <div className="formpair"><label>Goal area<select name="area" defaultValue={editing?.area}><option>Personal</option><option>Career</option><option>Health</option></select></label>
 <label>Activity to count<select name="category" defaultValue={editing?.category}>{categories.map(c=><option key={c}>{c}</option>)}</select></label></div>
 <div className="formpair"><label>Sessions<input type="number" name="count" required min={1} max={10000} defaultValue={editing?.count||3}/></label>
 <label>Target period<select name="period" defaultValue={editing?.weekly===false?'total':'weekly'}><option value="weekly">Every week</option><option value="total">Total sessions</option></select></label></div>
 <div className="formpair"><label>Start date<input type="date" name="start" required defaultValue={editing?.start||day}/></label>
 <label>Deadline (optional)<input type="date" name="deadline" defaultValue={editing?.deadline}/></label></div>
 <small>Each positive result in the selected category counts once. Weekly targets restart every seven days from your start date.</small>
 <button>Save target</button>{editing&&<button type="button" onClick={()=>edit(undefined)}>Cancel edit</button>}
 </form></details>}
 <p role="status">{error}</p>
 {!manage&&<p>Estimates use your recorded pace through {day}. Plans alone do not count.</p>}
 {targets.map(t=>{
 const end=t.deadline&&day>t.deadline?t.deadline:day
 const start=t.weekly&&end>=t.start?offset(t.start,7*Math.floor(daysBetween(t.start,end)/7)):t.start
 const deadline=t.weekly&&(!t.deadline||offset(start,6)<t.deadline)?offset(start,6):t.deadline
 const done=records.filter(r=>r.day>=start&&r.day<=end&&r.category===t.category&&(r.actual??0)>0).length
 const left=Math.max(0,t.count-done)
 return <section className="row" key={t.id}><div><b>{t.title}</b>
 <p>{t.area} · {t.category} · {done} of {t.count} sessions {t.weekly?'this week':'total'}</p>
 <progress value={Math.min(done,t.count)} max={t.count} aria-label={t.title+' sessions'}/>
 <p>{start}{deadline?' to '+deadline:''}</p>
 <strong>{day<t.start?'Starts '+t.start:deadline&&day>deadline&&left?'Deadline passed · '+left+' sessions left':estimate(left,daysBetween(start,end)+1,done,end,deadline)}</strong></div>
 {manage&&<div className="actions"><button onClick={()=>edit(t)}>Edit target</button><button onClick={()=>{if(confirm('Delete this target? Your activities stay saved.'))store(targets.filter(x=>x.id!==t.id))}}>Delete target</button></div>}</section>
 })}
 {!manage&&goals.map(g=>{
 const logged=records.filter(r=>r.day<=day&&r.id.startsWith(g.id+'/')&&(r.actual??0)>0)
 const left=remainingSteps(logged,g).reduce((sum,n)=>sum+n,0)
 const done=g.steps.reduce((sum,s,i)=>sum+(s.archived?0:s.minutes-remainingSteps(logged,g)[i]),0)
 const first=logged.map(r=>r.day).sort()[0]
 return <section className="row" key={g.id}><div><b>{g.title}</b><p>{left} minutes left {g.deadline?'· Due '+g.deadline:''}</p>
 <strong>{estimate(left,first?daysBetween(first,day)+1:1,done,day,g.deadline||'')}</strong></div></section>
 })}
 </article>
}
