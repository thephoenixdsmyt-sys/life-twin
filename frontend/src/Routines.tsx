import {useEffect,useState,type FormEvent} from 'react'
import type {SupabaseClient} from '@supabase/supabase-js'
const profileFields=[
 ['display_name','Preferred name'],['degree','Degree programme'],['academic_year','Academic year'],['career_role','Career aspiration'],['existing_skills','Existing skills'],['desired_skills','Skills to develop'],['timetable','College timetable'],['commute_minutes','Daily commute (minutes)'],['study_minutes','Available daily study time (minutes)'],['personal_goals','Personal goals'],['preferred_routine','Preferred routine']
]
type Props={db:SupabaseClient,user:string}
export function Profile({db,user}:Props){
 const [profile,load]=useState<Record<string,string>|null>(null),[notice,say]=useState(''),[busy,wait]=useState(false)
 useEffect(()=>{let live=true;db.from('profiles').select('*').eq('id',user).maybeSingle().then(({data,error})=>{if(live){if(error)say(error.message);else load(data||{})}});return()=>{live=false}},[db,user])
 async function save(e:FormEvent<HTMLFormElement>){e.preventDefault();const values=Object.fromEntries(Array.from(new FormData(e.currentTarget),([k,v])=>[k,String(v).trim()||null]));wait(true);const {error}=await db.from('profiles').upsert({id:user,...values});wait(false);say(error?error.message:'Profile saved')}
 return <article><h2>Profile and routines</h2><p>All fields are optional. You can return to your dashboard at any time.</p>{profile&&<form onSubmit={save}>{profileFields.map(([key,label])=>{const numeric=key==='academic_year'||key.endsWith('_minutes');return <label key={key}>{label}<input name={key} type={numeric?'number':'text'} min={key==='academic_year'?1:0} max={key.endsWith('_minutes')?1440:undefined} defaultValue={profile[key]||''}/></label>})}<button disabled={busy}>Save profile</button></form>}<p role="status">{notice}</p></article>
}
type Entry={id:string,habit_id:string,day:string,completions:number}
export function CheckIns({db,user}:Props){
 const [habits,setHabits]=useState<{id:string,title:string}[]>([]),[entries,list]=useState<Entry[]>([]),[revision,refresh]=useState(0),[busy,wait]=useState(false),[notice,say]=useState('')
 useEffect(()=>{let live=true;Promise.all([db.from('habits').select('id,title').eq('user_id',user).order('title'),db.from('habit_history').select('id,habit_id,day,completions').eq('user_id',user).order('day',{ascending:false}).limit(100)]).then(([h,e])=>{if(live){if(h.error||e.error)say((h.error||e.error)!.message);else {setHabits(h.data||[]);list(e.data||[])}}});return()=>{live=false}},[db,user,revision])
 async function save(e:FormEvent<HTMLFormElement>){e.preventDefault();const values=Object.fromEntries(new FormData(e.currentTarget));wait(true);const {error}=await db.from('habit_history').upsert({...values,user_id:user},{onConflict:'habit_id,day'});wait(false);say(error?.message||'Check-in saved');if(!error)refresh(v=>v+1)}
 return <article><h2>Habit check-ins</h2>{habits.length?<form onSubmit={save}><label>Habit<select name="habit_id">{habits.map(h=><option key={h.id} value={h.id}>{h.title}</option>)}</select></label><label>Date<input required name="day" type="date"/></label><label>Completions<input required name="completions" type="number" min="0" step="1"/></label><button disabled={busy}>Save daily total</button></form>:<p>Create a habit in the habits tracker to log a check-in.</p>}<p role="status">{notice}</p><h3>Recent check-ins</h3>{entries.map(e=><p key={e.id}>{e.day} · {habits.find(h=>h.id===e.habit_id)?.title} · {e.completions} completed</p>)}</article>
}
