/// <reference types="vite/client" />
import type {Session} from '@supabase/supabase-js'
import {useState,useEffect,useRef,type FormEvent} from 'react'

import {Backup} from './Backup'
import Coach from './Coach'
import {Profile,CheckIns} from './Routines'
import GoalProgress from './GoalProgress'
import PersonalSummary from './PersonalSummary'
import {db, syncOnly} from './supabase'
type Field={name:string,label:string,type?:string,options?:string[],min?:number}
const fields:Record<string,Field[]>={
 goals:[{name:'title',label:'Goal'},{name:'category',label:'Category',options:['Academic','Career','Fitness','Lifestyle','Skill development','Personal']},{name:'deadline',label:'Deadline',type:'date'},{name:'target',label:'Target',type:'number',min:0.01},{name:'unit',label:'Unit'},{name:'status',label:'Status',options:['active','paused','completed']}],
 activities:[{name:'kind',label:'Activity'},{name:'quantity',label:'Amount',type:'number',min:0},{name:'unit',label:'Unit'},{name:'activity_date',label:'Date',type:'date'}],
 habits:[{name:'title',label:'Habit'},{name:'frequency',label:'Frequency',options:['daily','weekly']},{name:'target',label:'Target count',type:'number',min:1}],
 skills:[{name:'title',label:'Skill'},{name:'level',label:'Self-assessed level',options:['Beginner','Developing','Proficient','Advanced']}],
 tasks:[{name:'title',label:'Task'},{name:'deadline',label:'Due date',type:'date'},{name:'status',label:'Status',options:['planned','completed']}]
}
type Row=Record<string,string>
function Tracker({user,table}:{user:string,table:string}){
 const [goals,setGoals]=useState<{id:string,title:string,unit:string}[]>([])
 useEffect(()=>{if(table!=='activities')return;let live=true;db!.from('goals').select('id,title,unit').eq('user_id',user).order('title').then(({data,error})=>{if(live){if(error)say(error.message);else setGoals(data||[])}});return()=>{live=false}},[table,user])
 const [rows,list]=useState<Row[]>([]),[editing,edit]=useState<Row|null>(null),[notice,say]=useState(''),[revision,reload]=useState(0),[busy,wait]=useState(false)
 useEffect(()=>{let live=true;db!.from(table).select('*').eq('user_id',user).order('created_at',{ascending:false}).then(({data,error})=>{if(live){if(error)say(error.message);else list(data||[])}});return()=>{live=false}},[revision,table,user])
 async function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault();const form=e.currentTarget;const values:Record<string,FormDataEntryValue|null>=Object.fromEntries(new FormData(form));if(table==='activities'&&!values.goal_id)values.goal_id=null;wait(true)
  try {const query=db!.from(table);const {error}=editing?await query.update(values).eq('user_id',user).eq('id',editing.id):await query.insert({...values,user_id:user});if(error)throw error;edit(null);form.reset();reload(v=>v+1);say('Saved')}catch(e){say((e as Error).message)}finally{wait(false)}
 }
 async function remove(row:Row){if(!confirm('Delete this record?'))return;const {error}=await db!.from(table).delete().eq('id',row.id).eq('user_id',user);if(error)say(error.message);else{edit(null);reload(v=>v+1);say('Deleted')}}
 return <article><h2>{editing?'Edit record':'Add record'}</h2><form key={editing?.id||'new'} onSubmit={save}>{table==='activities'&&<label>Linked goal<select name="goal_id" defaultValue={editing?.goal_id||''}><option value="">No goal</option>{goals.map(g=><option key={g.id} value={g.id}>{g.title} ({g.unit})</option>)}</select></label>}{fields[table].map(f=><label key={f.name}>{f.label}{f.options?<select name={f.name} defaultValue={editing?.[f.name]}>{f.options.map(o=><option key={o}>{o}</option>)}</select>:<input required name={f.name} defaultValue={editing?.[f.name]} type={f.type||'text'} min={f.min} step={f.type==='number'&&table!=='habits'?'any':undefined}/>}</label>)}<button disabled={busy}>Save record</button>{editing&&<button type="button" onClick={()=>edit(null)}>Cancel edit</button>}</form><p role="status">{notice}</p><h2>History</h2>{!rows.length&&<p>No records yet.</p>}{rows.map(r=><div className="row" key={r.id}><span>{fields[table].map(f=>r[f.name]).join(' Â· ')}</span><button onClick={()=>edit(r)}>Edit</button><button onClick={()=>remove(r)}>Delete</button></div>)}</article>
}
export default function Account(){
 const [session,auth]=useState<Session|null>(null),[mode,setMode]=useState('Sign in'),[notice,say]=useState(''),[table,choose]=useState('overview')
 useEffect(()=>{if(!db)return;const {data}=db.auth.onAuthStateChange((event,s)=>{auth(s);if(event==='PASSWORD_RECOVERY')setMode('Set password')});return()=>data.subscription.unsubscribe()},[])
 const [submitting,setSubmitting]=useState(false)
 const submission=useRef(false)
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault()
  if(!db||submission.current)return
  submission.current=true
  setSubmitting(true)
  say('')
  const data=new FormData(event.currentTarget)
  const email=String(data.get('email')||'').trim()
  const password=String(data.get('password')||'')
  const redirectTo=new URL(import.meta.env.BASE_URL+'?account=1',location.origin).href
  const registerNotice='Check your email for a confirmation link. If you already registered, sign in or recover your password.'
  try {
   const result=mode==='Sign in'?await db.auth.signInWithPassword({email,password})
    :mode==='Register'?await db.auth.signUp({email,password,options:{emailRedirectTo:redirectTo}})
    :mode==='Set password'?await db.auth.updateUser({password})
    :await db.auth.resetPasswordForEmail(email,{redirectTo})
   if(result.error){
    const duplicateSignup=mode==='Register'&&['user_already_exists','email_exists'].includes(result.error.code??'')
    if(mode==='Register'&&result.error.code==='unexpected_failure'&&result.error.message==='Database error saving new user'){
     say('Could not confirm registration. Check your email for a confirmation link. If you already registered, sign in or recover your password.')
     return
    }
    if(!duplicateSignup)throw result.error
   }
   say(mode==='Register'?registerNotice:mode==='Recover password'?'Check your email for recovery instructions.':'Saved')
   if(mode==='Set password')setMode('Sign in')
  }catch(error){say((error as Error).message)}
  finally{submission.current=false;setSubmitting(false)}
 }
 if(!db)return <article><h2>Connect your account workspace</h2><p>Account access requires the Supabase project URL and publishable key in the frontend configuration. Your local journal is available under My day.</p></article>
 if(syncOnly)return <article><h2>Cloud sync</h2>
 {session?<><p>{session.user.email}</p><Backup key={session.user.id} db={db} user={session.user.id}/><button onClick={()=>db?.auth.signOut({scope:'local'})}>Sign out on this device</button></>:<>
 <p>Use an existing account on the connected project. Sign-in alone does not transfer data.</p>
 <form onSubmit={submit}><label>Email<input type="email" required autoComplete="username" name="email"/></label><label>Password<input type="password" autoComplete="current-password" required name="password"/></label><button disabled={submitting}>{submitting?'Signing in…':'Sign in'}</button></form></>}<p role="status">{notice}</p></article>
 return <>{session&&mode!=='Set password'?<><header>{session.user.email}<button onClick={async()=>{const {error}=await db!.auth.signOut();say(error?.message||'Signed out')}}>Sign out</button></header><Backup db={db} user={session.user.id}/><label>Tracker<select value={table} onChange={e=>choose(e.target.value)}>{["overview","profile",...Object.keys(fields),"check-ins","coach"].map(t=><option key={t}>{t}</option>)}</select></label>{table==="profile"?<Profile key={session.user.id} db={db} user={session.user.id}/>:table==="check-ins"?<CheckIns key={session.user.id} db={db} user={session.user.id}/>:table==="overview"?<><PersonalSummary key={session.user.id} db={db}/><GoalProgress key={"goals"+session.user.id} db={db} user={session.user.id}/></>:table==="coach"?<Coach key={session.user.id} token={session.access_token}/>:<Tracker key={session.user.id+table} user={session.user.id} table={table}/>}</>:<article><h2>{mode}</h2><form onSubmit={submit}>{mode!=='Set password'&&<label>Email<input required type="email" name="email"/></label>}{mode!=='Recover password'&&<label>Password<input required type="password" name="password" minLength={6}/></label>}<button disabled={submitting}>{submitting?'Please wait…':mode}</button></form>{['Sign in','Register','Recover password'].filter(m=>m!==mode).map(m=><button key={m} disabled={submitting} onClick={()=>{setMode(m);say('')}}>{m}</button>)}</article>}<p role="status">{notice}</p></>
}




