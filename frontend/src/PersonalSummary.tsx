import {useEffect,useState} from 'react'
import type {SupabaseClient} from '@supabase/supabase-js'

import {Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis} from 'recharts'

type Day = {
 day: string
 records: number
 sample_records: number
 study_minutes: number | null
 coding_minutes: number | null
 sample_study: number | null
 sample_coding: number | null
}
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
 const [showSample, setShowSample] = useState(false)
 const daily = summary?.daily ?? []
 const hasSample = daily.some(row => row.sample_records > 0)
 const hasPersonal = daily.some(row => row.records > 0)
 const sample = hasSample && (!hasPersonal || showSample)
 const rows = daily.filter(row => sample ? row.sample_records : row.records).map(row => ({
   day: row.day,
   records: sample ? row.sample_records : row.records,
   Study: sample ? row.sample_study : row.study_minutes,
   Coding: sample ? row.sample_coding : row.coding_minutes,
 }))
 function total(metric: 'Study' | 'Coding') {
   const values = rows.map(row => row[metric]).filter(value => value != null)
   if (!values.length) return 'No time logged'
   const minutes = values.reduce((sum, value) => sum + Number(value), 0)
   return Math.floor(minutes / 60) + 'h ' + Number((minutes % 60).toFixed(1)) + 'm'
 }
 return <>
   <article>
     <h2>Performance</h2>
     <label>Reporting period
       <select value={period} onChange={event => {
         const value = event.target.value
         choose(value)
         if (value !== 'custom') {
           setEnd(today)
           setStart(shift(today, 1 - Number(value)))
         }
       }}>
         <option value="1">Today</option>
         <option value="7">Last seven days</option>
         <option value="14">Last fourteen days</option>
         <option value="30">Last thirty days</option>
         <option value="custom">Custom dates</option>
       </select>
     </label>
     {period === 'custom' && <div className="row">
       <label>From<input type="date" value={start} onChange={event => setStart(event.target.value)}/></label>
       <label>Through<input type="date" value={end} onChange={event => setEnd(event.target.value)}/></label>
     </div>}
     <p>{start} through {end}</p>
     {error && <p role="alert">{error}</p>}
     {!error && !summary && <p role="status">Loading your records…</p>}
     {hasSample && hasPersonal && <label>Show
       <select value={sample ? 'sample' : 'personal'} onChange={event => setShowSample(event.target.value === 'sample')}>
         <option value="personal">My activities</option>
         <option value="sample">Sample activities</option>
       </select>
     </label>}
     {summary && <>
       <h3>{sample ? 'Sample data · ' : ''}Minutes per recorded day</h3>
       {rows.some(row => row.Study != null || row.Coding != null) ? <>
         <p>Study <strong>{total('Study')}</strong> · Coding <strong>{total('Coding')}</strong></p>
         <ResponsiveContainer width="100%" height={260}>
           <BarChart data={rows} margin={{top:12,right:10,left:0,bottom:0}}>
             <CartesianGrid vertical={false} stroke="currentColor" opacity={0.12}/>
             <XAxis dataKey="day" tickFormatter={date => date.slice(5)} minTickGap={18} fontSize={12} stroke="currentColor"/>
             <YAxis width={38} fontSize={12} stroke="currentColor"/>
             <Tooltip contentStyle={{background:'#fff',color:'#17213a',borderRadius:10}} cursor={{fill:'#8999cb22'}}/>
             <Legend/>
             <Bar dataKey="Study" fill="#7264df" radius={[4,4,0,0]} maxBarSize={30}/>
             <Bar dataKey="Coding" fill="#159988" radius={[4,4,0,0]} maxBarSize={30}/>
           </BarChart>
         </ResponsiveContainer>
       </> : <p>Log Study or Coding in minutes or hours under Account / Activities to see your graph.</p>}
     </>}
   </article>
   {summary && <>
     <div className="cards">
       <article><small>Active goals</small><strong>{summary.active_goals}</strong></article>
       <article><small>Completed goals</small><strong>{summary.completed_goals}</strong></article>
       <article><small>Recorded skills</small><strong>{summary.skills}</strong></article>
     </div>
     <article>
       <p>{summary.completed_tasks} of {summary.due_tasks} tasks due in this period completed.</p>
       <h3>{sample ? 'Sample activity history' : 'Activity history'}</h3>
       {rows.length ? rows.map(row => <div className="row" key={row.day}>
         <time>{row.day}</time><span>{row.records} activities</span>
         <span>Study {row.Study == null ? '—' : row.Study + ' min'}</span>
         <span>Coding {row.Coding == null ? '—' : row.Coding + ' min'}</span>
       </div>) : <p>No activities recorded during this period.</p>}
     </article>
   </>}
 </>
}
