import {test} from 'node:test'
import assert from 'node:assert/strict'
import {report,totals,payoutDay,newCode,cleanCode} from '../server/partnerReport.js'
const now=Date.parse('2026-12-20T12:00Z')
test('referral formats preserve existing links',()=>{
 const code=newCode()
 assert.equal(cleanCode(code.toUpperCase()),code)
 assert.equal(cleanCode('a'.repeat(32)),'a'.repeat(32))
 assert.equal(cleanCode({}),null)
})
test('local month and year rollover, no double counting',()=>{
 assert.equal(payoutDay('2027-01-01T01:00Z').slice(0,10),'2027-01-10')
 const receipt={cents:599,due_at:'2026-12-20T11:00Z'}
 assert.deepEqual(totals([receipt,{...receipt,settled_at:now},{...receipt,voided_at:now},{...receipt,due_at:'2027-01-02T01:00Z'}],now),{available:599,pending:599,paid:599,next:'2027-01-10T15:00:00.000Z',nextAmount:599})
})
test('subscriber summaries omit identity and exclude canceled or exhausted commissions',()=>{
 const refs=[{partner:'partner',member:'secret',linked_at:'2026-11-01'}]
 const sub={user_id:'secret',status:'active',current_period_end:'2027-01-01',email:'private'}
 const row={member:'secret',invoice:'invoice-id',cents:599,paid_at:'2026-12-01'}
 const list=report(refs,[sub],[row],now)
 assert.equal(list[0].estimate,599)
 assert.doesNotMatch(JSON.stringify(list),/secret|private|invoice-id/)
 assert.equal(report(refs,[{...sub,status:'canceled'}],[row],now)[0].estimate,0)
 assert.equal(report(refs,[sub],[row,row,row],now)[0].earned,1198)
 assert.equal(report(refs,[sub],[row,row],now)[0].estimate,0)
})
