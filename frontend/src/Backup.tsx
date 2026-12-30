import {seal,unseal} from './vault'
import {useState} from 'react'
import {z} from 'zod'
import type {SupabaseClient} from '@supabase/supabase-js'
import {entries,persist} from './Journal'

const text=z.string(),id=text.min(1),amount=z.number().nonnegative().nullable()
const question=z.object({question:text,options:z.array(text).length(3),correct:z.number().int().min(0).max(2),explanation:text})
const draft=z.object({answers:z.record(text,z.number().int().min(0).max(2)),attempt:z.number().int().nonnegative(),lesson:z.object({questions:z.array(question).refine(items=>[3,5,10].includes(items.length)),example:text,exercise:text}).optional()})
const grade=z.object({score:z.number(),total:z.number(),results:z.array(z.object({answer:text,explanation:text,correct:z.boolean()}))})
const goal=z.object({deadline:z.iso.date().nullish(),id,title:id,steps:z.array(z.object({title:id,details:text.nullish(),minutes:z.number().positive(),sessionKey:text.optional(),archived:z.boolean().optional(),kind:z.enum(['stage','project']).nullish()})).min(1),session_minutes:z.number().positive().nullish(),weekdays_only:z.boolean().optional(),quiz_topic:text.nullish(),roadmap:text.optional()})
const schema=z.object({
 targets:z.array(z.object({id,title:id,category:id,area:id,start:z.iso.date(),count:z.number().int().positive(),weekly:z.boolean(),deadline:z.union([z.iso.date(),z.literal('')])})).default([]),version:z.literal(1),role:text.optional(),saved:z.iso.datetime(),
 records:z.array(z.object({id,title:id,category:id,unit:id,day:z.iso.date(),time:text.optional(),note:text,planned:amount,actual:amount,created:z.number().optional(),sharedMinutes:z.number().nonnegative().optional()})),
 goals:z.array(goal),skills:z.record(text,text),attempts:z.array(z.object({topic:id,date:text,grade,variant:z.number().optional(),items:z.array(z.object({question:text,options:z.array(text)})).optional(),choices:z.array(z.number()).optional(),level:text.optional(),goalId:text.optional(),milestone:text.optional()})),
 drafts:z.record(text.startsWith('life-twin-draft-'),draft),code:z.record(z.string().regex(/^life-twin-code-(SQL|JavaScript|Python|Java)$/),text)
})
const keys={targets:'life-twin-targets',goals:'life-twin-learning-goals',skills:'life-twin-skill-assessments',attempts:'life-twin-quiz-attempts'}
function extra(prefix:string){return Object.keys(localStorage).filter(k=>k.startsWith(prefix))}
async function snapshot(){
 const read=(key:string)=>JSON.parse(localStorage.getItem(key)||'null')
 return schema.parse({version:1,targets:read(keys.targets)??[],role:localStorage.getItem('life-twin-role')||'',saved:new Date().toISOString(),records:await entries(),goals:read(keys.goals)??[],skills:read(keys.skills)??{},attempts:read(keys.attempts)??[],
 drafts:Object.fromEntries(extra('life-twin-draft-').map(k=>[k,read(k)])),code:Object.fromEntries(extra('life-twin-code-').map(k=>[k,localStorage.getItem(k)]))})
}
type Snapshot=z.infer<typeof schema>
function write(data:Snapshot){
 localStorage.setItem('life-twin-role',data.role||'')
 for(const k of [...extra('life-twin-draft-'),...extra('life-twin-code-')])localStorage.removeItem(k)
 for(const k of Object.keys(keys) as (keyof typeof keys)[])localStorage.setItem(keys[k],JSON.stringify(data[k]))
 for(const [k,v] of Object.entries(data.drafts))localStorage.setItem(k,JSON.stringify(v))
 for(const [k,v] of Object.entries(data.code))localStorage.setItem(k,v)
}
async function restore(input:unknown){
 const data=schema.parse(input)
 if(new Set(data.records.map(r=>r.id)).size!==data.records.length||new Set(data.goals.map(g=>g.id)).size!==data.goals.length)throw Error('Duplicate records in backup.')
 if(!confirm('Replace this browser’s journal, goals, quizzes, code and ratings with '+data.records.length+' activities and '+data.goals.length+' goals from '+new Date(data.saved).toLocaleString()+'? Download your current backup first.'))return
 const before=await snapshot()
 try{write(data);await persist(data.records,false,before.records.map(r=>r.id))}
 catch(error){write(before);throw error}
 sessionStorage.removeItem('quizGoal');sessionStorage.removeItem('quizTopic')
 location.assign(location.pathname)
}
export function Backup({db,user}:{db?:SupabaseClient,user?:string}){
 const [pass,unlock]=useState('')
 const [notice,say]=useState(''),[busy,wait]=useState(false)
 async function run(task:()=>Promise<void>){
  wait(true);say('')
  try{await task()}catch(e){say(e instanceof z.ZodError||e instanceof SyntaxError?'Invalid Life Twin backup. Check the file.':(e as Error).message)}finally{wait(false)}
 }
 return <article><h2>{db?'Account sync':'Backup and restore'}</h2>
 <p>Includes activities, notes, learning goals, ratings, quizzes and practice code. {db?'Manual sync replaces the destination copy.':'Keep this unencrypted file private.'}</p>
 {db?<><label>Backup passphrase<input type="password" autoComplete="off" value={pass} onChange={e=>unlock(e.target.value)}/></label>
 <p>Use at least 12 characters and save this separately. You need the same passphrase to restore on another device. Lost passphrases cannot be recovered. Chats stay in this browser.</p>
 <button disabled={busy||pass.length<12} onClick={()=>run(async()=>{
 if(!confirm('Replace your account backup with this browser’s data?'))return
 const {error}=await db.from('life_twin_journal_backups').upsert({user_id:user,payload:await seal(await snapshot(),pass)})
 if(error)throw error
 unlock('');say('Account backup updated.')
 })}>Upload browser data</button>
 <button disabled={busy||pass.length<12} onClick={()=>run(async()=>{
 const {data,error}=await db.from('life_twin_journal_backups').select('payload').eq('user_id',user).maybeSingle()
 if(error)throw error
 if(!data)throw Error('No account backup yet.')
 await restore(await unseal(data.payload,pass))
 })}>Restore account data</button></>:<>
 <button disabled={busy} onClick={()=>run(async()=>{
 const file=document.createElement('a')
 file.href=URL.createObjectURL(new Blob([JSON.stringify(await snapshot())],{type:'application/json'}))
 file.download='life-twin-'+Date.now()+'.json';file.click();setTimeout(()=>URL.revokeObjectURL(file.href),5000)
 })}>Download backup</button>
 <label>Restore backup<input type="file" accept=".json" disabled={busy} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void run(async()=>{await restore(JSON.parse(await file.text()))})}}/></label></>}
 <p role="status">{notice}</p></article>
}
