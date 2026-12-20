import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PGlite} from '@electric-sql/pglite'
import {readFile} from 'node:fs/promises'
test('private partners, unique referrals and two chronological payments',async()=>{
 const db=new PGlite()
 try{
 for(const path of ['./schema.sql','../supabase/migrations/202612190002_partners.sql'])await db.exec(await readFile(new URL(path,import.meta.url),'utf8'))
 const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002'
 await db.exec(`insert into auth.users(id) values ('${a}'),('${b}');
 set role service_role;
 insert into cp_partners(id,legal_name,email,pix,terms_version,terms_text) values ('${a}','A','a','pix','1','test');
 insert into cp_referrals(member,partner) values ('${b}','${a}');`)
 for(const id of [a,b])await assert.rejects(db.exec(`insert into cp_referrals(member,partner) values ('${id}','${a}')`))
 for(const i of [3,1,2])await db.exec(`insert into cp_receipts(invoice,member,subscription,cents,paid_at,due_at) values ('inv${i}','${b}','s',599,now()+interval '${i} days',now())`)
 assert.deepEqual((await db.query('select invoice from cp_ledger order by invoice')).rows.map(x=>x.invoice),['inv1','inv2'])
 await db.exec('reset role;set role authenticated')
 await assert.rejects(db.exec('select * from cp_partners'),/permission denied/)
 }finally{await db.close()}
})
