import test from 'node:test'
import assert from 'node:assert/strict'
import {customerActivity,partnerActivity} from '../src/domain/crmMetrics.js'
const day=n=>new Date(Date.UTC(2027,9,31-n)).toISOString().slice(0,10)
for (const [type,window,limit] of [['Student',30,5],['Traveler',120,3],['Business',60,0]]){
 for(const n of [window-1,window,window+1]) test(type+' aktiflik gün farkı '+n,()=>{
 const row=limit?customerActivity(type,[{PlanDate:day(n)}],day(0)):partnerActivity(['FreeListing','MenuVerified'].map((EventType,i)=>({EventDate:day(i?n:150)+'T11:00:00+03:00',RelationshipStage:'Listed',EventType})),day(0))
 assert.equal(row.active,n<window)
 })
 if(limit)for(const n of [limit-1,limit,limit+1])test(type+' farklı gün ve tekrarlı satır '+n,()=>{
 const plans=Array.from({length:n},(_,i)=>({PlanDate:day(i)}))
 const row=customerActivity(type,[...plans,...plans],day(0))
 assert.equal(type==='Student'?row.loyal:row.repeat,n>=limit)
 })
}
