import {Target,ArrowRight} from 'lucide-react'
import Markdown from 'react-markdown'
import type {Entry} from './Journal'

export type GoalStep={title:string,minutes:number,sessionKey?:string,archived?:boolean,details?:string,kind?:"stage"|"project"}
export type GoalDraft={deadline?:string|null,title:string,steps:GoalStep[],roadmap?:string,session_minutes?:number|null,weekdays_only?:boolean,quiz_topic?:string|null}
export type LearningGoal=GoalDraft&{id:string}
export function roadmapText(goal:GoalDraft){
 return [goal.title,...goal.steps.filter(step=>!step.archived).map((step,index)=>
  `### ${index+1}. ${step.kind==='project'?'Project: ':''}${step.title} (${step.minutes} min)

${step.details||''}`)].join('\n\n')
}
export function milestonePrefix(goal:LearningGoal,index:number){
 return goal.id+'/'+(goal.steps[index].sessionKey??index)
}
export function sessionsFor(records:Entry[],goal:LearningGoal,index:number){
 const prefix=milestonePrefix(goal,index)
 return records.filter(record=>record.id===prefix||record.id.startsWith(prefix+'/'))
}
export function remainingSteps(records:Entry[],goal:LearningGoal,includeQueued=false){
 return goal.steps.map((step,index)=>step.archived?0:Math.max(0,step.minutes-sessionsFor(records,goal,index).reduce(
  (total,entry)=>total+(entry.actual??(includeQueued?entry.planned??0:0)),0)))
}
export function goalRevision(existing:LearningGoal,draft:GoalDraft,records:Entry[],keepSchedule:boolean){
 const retained:GoalStep[]=[]
 const proposed:GoalStep[]=draft.steps.map(step=>({...step,sessionKey:crypto.randomUUID()}))
 const removedSessions:Entry[]=[]
 const keptSessions:Entry[]=[]
 const sameTitle=(a:string,b:string)=>a.trim().toLowerCase()===b.trim().toLowerCase()
 for(const [index,step] of existing.steps.entries()){
  const sessions=sessionsFor(records,existing,index)
  const pending=sessions.filter(session=>session.actual===null)
  const logged=sessions.some(session=>session.actual!==null)
  const sessionKey=step.sessionKey??String(index)
  if(keepSchedule)keptSessions.push(...pending)
  else removedSessions.push(...pending)
  if(!logged&&(!keepSchedule||pending.length===0))continue
  const match=step.archived?-1:proposed.findIndex(item=>sameTitle(item.title,step.title))
  if(match>=0)proposed[match]={...proposed[match],sessionKey}
  else retained.push({...step,sessionKey,archived:step.archived||!keepSchedule||pending.length===0})
 }
 return {steps:[...retained,...proposed],removedSessions,keptSessions}
}
export function LearningGoals({goals,records,queue,openCoach,recover,practice,revise}:{goals:LearningGoal[],records:Entry[],queue:(goal:LearningGoal,index:number)=>Promise<void>,openCoach:()=>void,recover:(goal:LearningGoal)=>void,practice:(topic:string,goal?:LearningGoal)=>void,revise:(goal:LearningGoal)=>void}){
 return <section className="learning-goals">{goals.length===0?<article><Target size={26}/><h2>Start a learning goal</h2><p>Ask the AI coach for a roadmap, then save the suggested goal and work through its milestones.</p><button className="primary" onClick={openCoach}>Ask for a roadmap <ArrowRight size={16}/></button></article>:goals.map(goal=>{
   const progress=goal.steps.map((step,index)=>{
    const sessions=sessionsFor(records,goal,index)
    const queued=sessions.find(entry=>entry.actual===null)
    const logged=sessions.reduce((total,entry)=>total+(entry.actual??0),0)
    return {step,queued,logged,done:logged>=step.minutes}
   })
   const active=progress.filter(item=>!item.step.archived)
   const finished=active.filter(item=>item.done).length
   const next=progress.findIndex(item=>!item.step.archived&&!item.done)
   return <article key={goal.id}><h2>{goal.title}</h2><p>{finished} of {active.length} milestones complete</p>
    {goal.roadmap&&<details><summary>Original roadmap</summary><Markdown skipHtml components={{img:()=>null,a:({children})=><span>{children}</span>}}>{goal.roadmap}</Markdown></details>}
    <div className="actions"><button onClick={()=>revise(goal)}>Revise with AI coach</button><button onClick={()=>recover(goal)}>Plan remaining practice</button><button onClick={()=>practice(goal.quiz_topic||goal.title,goal)}>Practice {goal.quiz_topic||goal.title} quiz</button></div><progress aria-label={goal.title+' progress'} value={finished} max={active.length||1}/>
    {goal.deadline&&<p>Due {goal.deadline}</p>}
    <details open><summary>Milestone timeline</summary><ol>{progress.map(({step,queued,logged,done},index)=><li key={index}><div className="row"><div><b>{step.kind==='project'?'Project: ':''}{step.title}</b>{step.details&&<p>{step.details}</p>}<p>{step.archived?`Earlier milestone: ${logged} of ${step.minutes} minutes logged`:done?'Complete':queued?`Queued for ${queued.day}`:logged>0?`${logged} of ${step.minutes} minutes logged`:`${step.minutes} minutes`}</p></div>{index===next&&!queued&&<button className="primary" onClick={()=>void queue(goal,index)}>{logged>0?"Queue remaining practice":"Queue next step"} <ArrowRight size={16}/></button>}</div></li>)}</ol></details>
   </article>
 })}</section>
}
