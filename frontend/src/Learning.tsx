import { apiFetch } from './api'
import type {LearningGoal} from './LearningGoals'
import {useEffect,useState} from 'react'
import {RadarChart,Radar,PolarGrid,PolarAngleAxis,PolarRadiusAxis,ResponsiveContainer,Tooltip,Legend} from 'recharts'
type Row=Record<string,string>
async function request(path:string,body?:unknown){const r=await apiFetch('/api/'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});const json=await r.json();if(!r.ok)throw Error(typeof json.detail==='string'?json.detail:'Invalid input');return json}
export function Simulator({snapshots}:{snapshots:Row[]}){
 const [index,setIndex]=useState(0),[extra,change]=useState(15),[result,show]=useState(''),[busy,wait]=useState(false)
 const row=snapshots[index]
 async function simulate(){wait(true);show('');try{const base={remaining_days:+row.remaining_days,work:Math.max(0,+row.target_minutes-+row.progress_minutes),velocity:+row.progress_minutes/+row.observed_days,observed_days:+row.observed_days,mean_sleep:+row.mean_sleep,task_completion_rate:+row.task_completion_rate};const [a,b]=await Promise.all([request('forecast',base),request('forecast',{...base,velocity:base.velocity+extra})]);show('Current pace: '+a.days.toFixed(1)+' days remaining, '+(a.probability*100).toFixed(1)+'% achievement probability.\nHypothetical pace: '+b.days.toFixed(1)+' days remaining, '+(b.probability*100).toFixed(1)+'% achievement probability.')}catch(e){show(String(e))}finally{wait(false)}}
 return <article><h2>Explore a change of pace</h2><p>Experimental forecasts use the selected historical snapshot and a hypothetical daily work rate.</p><fieldset disabled={busy}><label>Goal snapshot<select value={index} onChange={e=>{setIndex(+e.target.value);show('')}}>{snapshots.map((r,i)=><option key={i} value={i}>{r.category} · day {r.observed_days}</option>)}</select></label><label>Extra minutes per day ({extra})<input type="range" min="0" max="180" value={extra} onChange={e=>{change(+e.target.value);show('')}}/></label><button onClick={simulate}>Compare forecasts</button></fieldset><pre role="status">{busy?"Calculating forecasts?":result}</pre></article>
}
export function Skills({history}:{history:Row[]}){
 const [targets,setTargets]=useState<Row[]>([]),[role,choose]=useState('Junior developer'),[error,say]=useState('')
 useEffect(()=>{request('career-targets').then(setTargets).catch(e=>say(e.message))},[])
 const latest=Object.fromEntries([...history].sort((a,b)=>a.date.localeCompare(b.date)).map(r=>[r.skill,+r.self_assessed_score]))
 const rows=targets.filter(t=>t.role===role).map(t=>({skill:t.skill,target:+t.target_score_0_100,level:latest[t.skill]}))
 return <article><h2>Career skill comparison</h2><p>Latest self-assessments compared with curated reference targets, on a 100-point scale.</p><label>Career role<select value={role} onChange={e=>choose(e.target.value)}>{[...new Set(targets.map(t=>t.role))].map(r=><option key={r}>{r}</option>)}</select></label><p role="status">{error}</p><ResponsiveContainer width="100%" height={320}><RadarChart data={rows}><PolarGrid/><PolarAngleAxis dataKey="skill"/><PolarRadiusAxis domain={[0,100]}/><Radar dataKey="level" name="Self-assessment" stroke="#5445c4" fill="#5445c4" fillOpacity={0.25}/><Radar dataKey="target" name="Role target" stroke="#197a76" fillOpacity={0}/><Legend/><Tooltip/></RadarChart></ResponsiveContainer>{rows.map(r=><div className="row" key={r.skill}><b>{r.skill}</b><span>{r.level===undefined?'Unassessed':Math.max(0,r.target-r.level).toFixed(1)+' points to target'}</span></div>)}</article>
}
type Question={question:string,options:string[]}
type Grade={score:number,total:number,results:{correct:boolean,answer:string,explanation:string}[]}
type Attempt={topic:string,date:string,grade:Grade,variant?:number,items?:Question[],choices?:number[],goalId?:string,milestone?:string,level?:string}
export function missedCards(){
 const cards=new Map<string,{question:string,answer:string,explanation:string,topic:string}>()
 const seen=new Set<string>()
 for(const item of readAttempts())item.items?.forEach((q,i)=>{
  if(seen.has(q.question))return
  seen.add(q.question)
  const result=item.grade.results[i]
  if(result&&!result.correct)cards.set(q.question,{question:q.question,answer:result.answer,explanation:result.explanation,topic:item.topic})
 })
 return Array.from(cards.values())
}
export function dueCards(){
 return missedCards().filter(c=>Number(localStorage.getItem('review-'+c.question)||0)<=Date.now())
}
export function Mistakes({attempt,close}:{attempt:Attempt,close:()=>void}){
 const [retry,setRetry]=useState<Record<number,string>>({})
 const [reviewed,mark]=useState(0)
 const cards=dueCards()
 return <article><h2>Review mistakes</h2><p>{attempt.topic} &middot; {attempt.grade.score} of {attempt.grade.total} correct</p>
 {attempt.grade.results.map((r,i)=>{
  if(r.correct)return null
  const q=attempt.items?.[i]
  return <section key={i}><h3>{i+1}. {q?.question||'Earlier attempt'}</h3>
  {q&&<p>Your answer was {q.options[attempt.choices?.[i]??-1]}</p>}
  <p>Correct answer <b>{r.answer}</b></p><p>{r.explanation}</p>
  {q&&<details><summary>Retry question {i+1}</summary>{q.options.map(o=><button key={o} onClick={()=>setRetry({...retry,[i]:o})}>{o}</button>)}
  {retry[i]&&<p role="status">{retry[i]===r.answer?'Correct!':'Try again'}</p>}</details>}</section>
 })}
 <button onClick={close}>Back to practice</button>
 <h3>Revision flashcards &middot; {cards.length} due</h3>
 {cards.slice(0,10).map(c=><details key={c.question}><summary>{c.question}</summary><p>{c.answer} &middot; {c.explanation}</p>
 {[1,3,7].map(days=><button key={days} onClick={()=>{localStorage.setItem('review-'+c.question,String(Date.now()+days*86400000));mark(reviewed+1)}}>Review in {days}d</button>)}</details>)}
 </article>
}
const attemptKey='life-twin-quiz-attempts'
const topics=['Programming','Python','Java','Aptitude']
export function readAttempts():Attempt[]{
 try{return JSON.parse(localStorage.getItem(attemptKey)||'[]')}catch{return []}
}
function CodingExercise({topic,goal,milestone}:{topic:string,goal?:LearningGoal,milestone:string}){
 if(topic==='Aptitude')return null
 const step=goal?.steps.find(item=>item.title===milestone)
 const name=step?.title.toLowerCase()||''
 const project=step?.kind==='project'
 const task=project?'Build the smallest working version of the selected project. Pick one input, produce the expected output, then try an empty or invalid input.'
  :/array|list|collection|loop/.test(name)?'Write a function that counts the even numbers in a list. Try [2, 7, 8] and an empty list.'
  :/condition|branch|control|if statement/.test(name)?'Read a number and print whether it is positive, negative, or zero. Try all three cases.'
  :/class|object|oop/.test(name)?'Create a class that represents a study session with a title and a duration. Create two instances and print their summaries.'
  :/setup|hello|install/.test(name)?'Set up your editor and run a program that prints your name and one learning goal on separate lines.'
  :'Write a function that takes two whole numbers and returns their sum. Test positive numbers, zero, and a negative number.'
 return <section><h3>Short coding exercise</h3>{step&&<p>Roadmap milestone - {step.title}</p>}
 <p>{task}</p><p>Try the code playground below{topic==='Java'?' using Java':topic==='Python'?' using Python':''}.</p>
 <details><summary>Check your work</summary><p>{/array|list|collection|loop/.test(name)&&!project?'The first list should return 2, and the empty list should return 0.':'Run the supplied cases or write down the outputs you expect, then compare each with what your program produces.'}</p></details></section>
}
import Sandbox from './Sandbox'
type Lesson={example:string,exercise:string,questions:(Question&{correct:number,explanation:string})[]}
type Draft={answers:Record<string,number>,lesson?:Lesson,attempt:number}
export function Quizzes({initialTopic='Programming',goal}:{initialTopic?:string,goal?:LearningGoal}){
 const [topic,choose]=useState(initialTopic)
 const [review,view]=useState<Attempt>()
 const cards=dueCards()
 const milestones=goal?.steps.filter(step=>!step.archived)??[]
 const [step,pick]=useState(milestones.find(m=>m.title===sessionStorage.quizStep)?.title||milestones[0]?.title||'')
 const [custom,setCustom]=useState('')
 const [busy,wait]=useState(false)
 const milestone=topic===goal?.quiz_topic||topic===goal?.title?step:''
 const [count,setCount]=useState(()=>Number(localStorage.getItem('quiz-length'))||10)
 const draftKey='life-twin-draft-'+JSON.stringify([topic,milestone,milestone?goal?.id:null])+(count===3?'':'-'+count)
 if(review)return <Mistakes attempt={review} close={()=>view(undefined)}/>
 return <article className="assessment"><h2>Practice assessment</h2>
 {!!cards.length&&<button onClick={()=>view(readAttempts().find(a=>a.grade.score<a.grade.total))}>Revision flashcards ({cards.length} due)</button>}
 <label>Topic<select disabled={busy} value={topic} onChange={e=>{sessionStorage.quizTopic=e.target.value;choose(e.target.value)}}>{Array.from(new Set([...topics,initialTopic,topic])).map(item=><option key={item}>{item}</option>)}</select></label>
 <form className="new-subject" onSubmit={e=>{e.preventDefault();if(custom.trim()){sessionStorage.quizTopic=custom.trim();choose(custom.trim());setCustom('')}}}><label>Another subject<input maxLength={180} value={custom} placeholder="SQL, economics, Spanish..." onChange={e=>setCustom(e.target.value)}/></label><button disabled={!custom.trim()||busy}>Select subject</button></form>
 {milestone&&<label>Roadmap milestone<select disabled={busy} value={step} onChange={e=>{sessionStorage.quizStep=e.target.value;pick(e.target.value)}}>{milestones.map((item,i)=><option key={i}>{item.title}</option>)}</select></label>}
 <label>Number of questions<select disabled={busy} value={count} onChange={e=>{localStorage.setItem('quiz-length',e.target.value);setCount(Number(e.target.value))}}>{[3,5,10].map(n=><option key={n} value={n}>{n} questions</option>)}</select></label>
 <Assessment key={draftKey} {...{count,topic,milestone,draftKey,goal,busy,wait,view}}/></article>
}
function Assessment({count,topic,milestone,draftKey,goal,busy,wait,view}:{view:(a:Attempt)=>void,count:number,topic:string,milestone:string,draftKey:string,goal?:LearningGoal,busy:boolean,wait:(v:boolean)=>void}){
 const latest=readAttempts().find(item=>item.topic===topic)
 const [single,toggle]=useState(false),[position,move]=useState(0)
 const [level,setLevel]=useState(latest&&latest.grade.score/latest.grade.total>=0.8?(latest.level==='Intermediate'||latest.level==='Advanced'?'Advanced':'Intermediate'):'Beginner')
 const [draft,update]=useState<Draft>(()=>JSON.parse(localStorage.getItem(draftKey)||'null')??{answers:{},attempt:latest?(latest.variant??0)+1:0})
 const {lesson,answers,attempt}=draft
 const [bank,setBank]=useState<Question[]>([])
 const [grade,show]=useState<Grade|null>(null),[history,setHistory]=useState(readAttempts)
 const [error,say]=useState('')
 const items=lesson?.questions??bank
 function save(next:Draft){localStorage.setItem(draftKey,JSON.stringify(next));update(next)}
 useEffect(()=>{
  if(lesson||!topics.includes(topic))return
  let live=true
  request('quizzes/'+topic+'?count='+count+'&variant='+(attempt)).then(q=>{if(live)setBank(q)}).catch(e=>{if(live)say(e.message)})
  return()=>{live=false}
 },[topic,attempt,lesson,count])
 async function generate(){
  wait(true);say('')
  try{
   const review=missedCards().filter(c=>c.topic===topic).slice(0,5).map(c=>c.question)
   const avoid=[...new Set([...items,...(latest?.items||[])].map(q=>q.question))]
   const generated=await request('journal/practice',{difficulty:level,review,avoid,count,subject:milestone?goal!.title:topic,milestone})
   move(0);save({lesson:generated,answers:{},attempt:attempt+1});show(null)
  }catch(e){say(String(e))}finally{wait(false)}
 }
 return <>
 <label>AI difficulty<select value={level} disabled={busy} onChange={e=>setLevel(e.target.value)}><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></label>
 <div className="ai-create"><p>Generate a lesson and {count} questions with NVIDIA using {milestone?'the goal title and selected milestone':'the subject'}, recent questions and missed topics. Generating again replaces current answers.</p>
 <button className="primary" disabled={busy} onClick={generate}>{busy?'Please wait...':'Generate AI quiz'}</button></div>
 <p role="status">{error}</p>
 <div className="practice-body"><div className="study-side">{lesson?<section><h3>Worked example</h3><p style={{whiteSpace:'pre-wrap'}}>{lesson.example}</p><h3>Try it yourself</h3><p>{lesson.exercise}</p><small>AI-generated material may contain mistakes.</small></section>:topics.includes(topic)&&<CodingExercise topic={topic} goal={milestone?goal:undefined} milestone={milestone}/>}
 <details><summary>Study resources</summary>
 <p>Use the examples, then close the reference and try the exercise from memory.</p>
 {(/sql/i.test(milestone+' '+topic+' '+(goal?.title||''))?[['SQLite SELECT guide','https://www.sqlite.org/lang_select.html']]:
 topic==='Python'?[['Python tutorial','https://docs.python.org/3/tutorial/']]:
 topic==='Java'?[['Java learning paths','https://dev.java/learn/']]:
 topic==='Aptitude'?[['Arithmetic practice','https://www.khanacademy.org/math/arithmetic']]:
 topic==='Programming'?[['JavaScript guide','https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide']]:
 [['Find a reference on Wikipedia','https://en.wikipedia.org/wiki/Special:Search?search='+encodeURIComponent(topic)]]).map(([name,url])=><a key={url} href={url} target="_blank" rel="noreferrer">{name}</a>)}</details>
 <Sandbox subject={(milestone?goal?.title:topic)||topic}/>
 </div><form className="question-set" onSubmit={async event=>{
  event.preventDefault();wait(true);say('')
  try{
   const results=lesson?.questions.map((q,i)=>({correct:q.correct===answers[i],answer:q.options[q.correct],explanation:q.explanation}))
   const result:Grade=results?{results,score:results.filter(r=>r.correct).length,total:results.length}:await request('quizzes/'+topic+'/grade',{count,variant:attempt,choices:items.map((_,i)=>answers[i])})
   const next=[{topic,items,choices:items.map((_,i)=>answers[i]),level:lesson?level:undefined,milestone,goalId:milestone?goal?.id:undefined,date:new Date().toISOString(),grade:result,variant:attempt},...readAttempts()]
   localStorage.setItem(attemptKey,JSON.stringify(next));setHistory(next);show(result);requestAnimationFrame(()=>document.getElementById('quiz-score')?.scrollIntoView({block:'center'}))
   localStorage.removeItem(draftKey)
  }catch(e){say(String(e))}finally{wait(false)}
 }}>
 {items.length>0&&<div className="completion"><p aria-live="polite">{Object.keys(answers).length} of {items.length} answered</p><progress max={items.length} value={Object.keys(answers).length} aria-label="Quiz progress"/></div>}
 {!!items.length&&!grade&&<label><span><input type="checkbox" checked={single} onChange={e=>{toggle(e.target.checked);move(0)}}/> One question at a time</span></label>}
 {items.map((q,i)=><fieldset hidden={single&&!grade&&i!==position} key={i} disabled={!!grade||busy}><legend><span>{i+1}. </span><span>{q.question}</span></legend>{q.options.map((o,j)=><label key={j}><span><input required type="radio" name={String(i)} checked={answers[i]===j} onChange={()=>save({...draft,answers:{...answers,[i]:j}})} value={j}/> {o}</span></label>)}</fieldset>)}
 {single&&!grade&&items.length>0&&<div className="actions"><button type="button" disabled={position===0} onClick={()=>move(position-1)}>Previous question</button>
 <span>{position+1} / {items.length}</span><button type="button" disabled={position===items.length-1} onClick={()=>move(position+1)}>Next question</button></div>}
 {items.length>0&&!grade&&<button disabled={busy||items.some((_,i)=>answers[i]===undefined)}>Grade answers</button>}</form></div>
 {grade&&<><h2 id="quiz-score">{grade.score} of {grade.total} correct</h2><button disabled={busy} type="button" onClick={()=>{if(lesson)return void generate();move(0);setBank([]);show(null);save({answers:{},attempt:attempt+1})}}>Practice again</button>{grade.results.map((r,i)=><p key={i}><b>{i+1}. {r.correct?'Correct':'Correct answer: '+r.answer}.</b> {r.explanation}</p>)}</>}
 <h2 className="history-title">Attempt history</h2>{history.length===0?<p>No graded attempts yet.</p>:history.map((item,index)=><details key={item.date+index}><summary>{item.topic} - {item.grade.score}/{item.grade.total} - {new Date(item.date).toLocaleString()}</summary>
 {item.grade.score<item.grade.total&&<button onClick={()=>{view(item);window.scrollTo(0,0)}}>Review mistakes</button>}<ol>{item.grade.results.map((r,i)=><li key={i}>{r.correct?'Correct: ':'Correct answer: '}{r.answer}. {r.explanation}</li>)}</ol></details>)}</>
}
