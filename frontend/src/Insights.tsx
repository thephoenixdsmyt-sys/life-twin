import { apiFetch } from './api'
import {useEffect,useState} from 'react'
type Event={date:string,score:number,study:number,expected_study:number,sleep:number,expected_sleep:number}
export function Insights(){
 const [events,list]=useState<Event[]|null>(null),[error,say]=useState('')
 useEffect(()=>{apiFetch('/api/demo/insights').then(async r=>{if(!r.ok)throw Error('Could not load behavioural insights');list(await r.json())}).catch(e=>say(e.message))},[])
 return <article><h2>Changes from your recent routine</h2><p>The isolation forest compares study and sleep deviations with patterns in synthetic training data. Each comparison uses the previous 14 recorded days.</p>{error?<p role="alert">{error}</p>:events===null?<p>Loading insights…</p>:events.length===0?<p>No unusual changes detected.</p>:events.map(e=><section key={e.date}><h3>{e.date}</h3><p>Study {e.study} min (recent average {e.expected_study.toFixed(0)}). Sleep {e.sleep} h (recent average {e.expected_sleep.toFixed(1)}). Model decision score {e.score.toFixed(3)}.</p></section>)}</article>
}
export function Explanations(){return <article><h2>Model explanations</h2><p>Feature contributions describe associations in synthetic data. Global charts summarize 128 held-out snapshots. Waterfalls explain one snapshot.</p>{['achievement','duration'].map(name=><details key={name}><summary>{name==='achievement'?'Achievement probability':'Remaining duration'}</summary>{['bar','waterfall'].map(kind=><img loading="lazy" key={kind} style={{width:'100%',maxWidth:760}} src={'/api/lab/explanations/'+name+'/'+kind} alt={name+' '+kind+' feature contribution chart'}/>)}</details>)}</article>}
