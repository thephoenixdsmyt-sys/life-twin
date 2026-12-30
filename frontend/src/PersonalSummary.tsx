import {useEffect,useState} from 'react'
import type {SupabaseClient} from '@supabase/supabase-js'

type Day={day:string,records:number,study_minutes:number|null}
type Summary={active_goals:number,completed_goals:number,skills:number,daily:Day[],due_tasks:number,completed_tasks:number}
function localDate(){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts()
 const get=(key:string)=>parts.find(p=>p.type===key)?.value
 return get('year')+'-'+get('month')+'-'+get('day')
}
function shift(day:string,offset:number){const date=new Date(day+'T12:00:00Z');date.setUTCDate(date.getUTCDate()+offset);return date.toISOString().slice(0,10)}
export default function PersonalSummary({db}:{db:SupabaseClient}){
 const today=localDate()
 const [end,setEnd]=useState(today),[start,setStart]=useState(shift(today,-6)),[period,choose]=useState('7')
 const [summary,setSummary]=useState<Summary|null>(null),[error,report]=useState('')
 useEffect(()=>{
   let live=true
   setSummary(null);report('')
   if(!start||!end||start>end){report('Choose an end date on or after the start date.');return}
   db.rpc('account_summary',{start_day:start,end_day:end}).then(({data,error})=>{
     if(live){if(error)report(error.message);else setSummary(data as Summary)}
   })
   return()=>{live=false}
 },[db,start,end])
 const measured=summary?.daily.filter(d=>d.study_minutes!==null)||[]
 return <><article><h2>Your progress</h2><label>Reporting period<select value={period} onChange={e=>{choose(e.target.value);if(e.target.value!=='custom'){setEnd(today);setStart(shift(today,1-Number(e.target.value)))}}}><option value="1">Today</option><option value="7">Last seven days</option><option value="30">Last thirty days</option><option value="custom">Custom dates</option></select></label>{period==='custom'&&<div className="row"><label>From<input type="date" value={start} onChange={e=>setStart(e.target.value)}/></label><label>Through<input type="date" value={end} onChange={e=>setEnd(e.target.value)}/></label></div>}<p>{start} through {end}</p>{error&&<p role="alert">{error}</p>}{!error&&!summary&&<p role="status">Loading your records…</p>}</article>{summary&&<><div className="cards">{[['Active goals',summary.active_goals],['Completed goals',summary.completed_goals],['Recorded skills',summary.skills]].map(([name,value])=><article key={name}><small>{name}</small><strong>{value}</strong></article>)}</div><article><h2>During this period</h2><p>{measured.length?(measured.reduce((n,d)=>n+Number(d.study_minutes),0)/60).toFixed(2)+' recorded study hours':'No study time recorded in minutes or hours.'}</p><p>{summary.completed_tasks} of {summary.due_tasks} tasks due in this period completed.</p><h3>Activity history</h3>{summary.daily.length?summary.daily.map(d=><div className="row" key={d.day}><time>{d.day}</time><span>{d.records} activity records</span><span>{d.study_minutes===null?'Study time unrecorded':d.study_minutes+' study minutes'}</span></div>):<p>No activities recorded during this period.</p>}</article></>}</>
}
