import type {Entry} from './Journal'

export function durationMinutes(entry:Entry, amount:number|null){
 const unit=entry.unit.trim().toLowerCase()
 if(unit==='minutes'||unit==='min')return amount??0
 if(unit==='hours'||unit==='h')return (amount??0)*60
 return 0
}

export function occupiedMinutes(records:Entry[],day:string){
 return records.filter(r=>r.day===day).reduce((sum,r)=>sum+Math.max(0,durationMinutes(r,r.actual??r.planned)-(r.sharedMinutes??0)),0)
}

function timeRange(entry:Entry){
 if(!entry.time)return null
 const minutes=durationMinutes(entry,entry.actual??entry.planned)
 if(minutes<=0)return null
 const start=Date.parse(entry.day+'T'+entry.time+'Z')/60000
 return [start,start+minutes]
}

export function findOverlaps(entry:Entry,records:Entry[]){
 const interval=timeRange(entry)
 if(!interval)return []
 return records.filter(other=>{
  if(other.id===entry.id)return false
  const range=timeRange(other)
  return range!==null&&interval[0]<range[1]&&range[0]<interval[1]
 })
}

export function dailyCommitments(records:Entry[],day:string){
 const commitments=records.filter(r=>r.actual===null||['Study','Coding','Focus session','Placement preparation'].includes(r.category))
 return occupiedMinutes(commitments,day)
}

export function availableMinutes(records:Entry[],day:string,budget:number,additional:boolean){
 const occupied=occupiedMinutes(records,day)
 return Math.max(0,Math.floor(Math.min(additional?budget:budget-dailyCommitments(records,day),1440-occupied)))
}
