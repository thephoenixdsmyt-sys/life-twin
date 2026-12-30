import {useEffect,useState} from 'react'
import type {SupabaseClient} from '@supabase/supabase-js'
type Goal={id:string,title:string,unit:string,target:number,completed:number,deadline:string,status:string}
export default function GoalProgress({db,user}:{db:SupabaseClient,user:string}){
 const [goals,list]=useState<Goal[]|null>(null),[error,report]=useState('')
 useEffect(()=>{let live=true;db.from('goal_progress').select('*').eq('user_id',user).order('deadline').then(({data,error})=>{if(live){if(error)report(error.message);else list(data||[])}});return()=>{live=false}},[db,user])
 return <article><h2>Account goal progress</h2><p>Totals include linked activity entries recorded in the goal's unit.</p>{error?<p role="alert">{error}</p>:goals===null?<p>Loading goals…</p>:goals.length===0?<p>Create a goal to start tracking progress.</p>:goals.map(g=><section key={g.id}><h3>{g.title}</h3><progress aria-label={g.title} value={Math.min(g.completed,g.target)} max={g.target}/><p>{Math.round(100*g.completed/g.target)}% · {g.completed} / {g.target} {g.unit} · {g.status} · due {g.deadline}</p></section>)}</article>
}
