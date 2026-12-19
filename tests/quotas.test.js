import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {randomUUID} from 'node:crypto';

test('Free quotas, invites, successful imports and paid access',async()=>{
 const db=new PGlite();
 const a=randomUUID(),b=randomUUID();
 const exec=sql=>db.exec(sql);
 const value=async(sql,args=[])=>(await db.query(sql,args)).rows[0].v;
 const login=async id=>exec("reset role;set role authenticated;select set_config('request.jwt.claim.sub','"+id+"',false)");
 const song={title:'Song',artist:'Test',lyrics_text:'Verse',duration_seconds:12,timecode_blocks:[]};
 const download=async(id=randomUUID(),data=song)=>value('select import_online_song($1,$2,$3) v',[a,id,data]);
 try{
  for(const path of ['schema.sql','../supabase/migrations/202609060001_audit_hardening.sql','../supabase/migrations/202612190001_two_plans.sql'])
   await exec(await fs.readFile(new URL(path,import.meta.url),'utf8'));
  await db.query("insert into auth.users(id,email) values ($1,'a@test.invalid'),($2,'b@test.invalid')",[a,b]);
  await login(a);
  await assert.rejects(download(),/permission denied/);
  const make=()=>value("insert into setlists(event_name) values ('Live') returning id v");
  const show=await make();
  await assert.rejects(make(),/FREE_SETLIST/);
  const invite=await value('select create_setlist_invite($1) v',[show]);
  await login(b);
  await make();
  await db.query('select accept_setlist_invite($1,$2)',[show,invite]);
  await exec('reset role; update setlist_members set collaborative=false; update setlist_invites set collaborative=false');
  await login(b);
  await db.query('select accept_setlist_invite($1,$2)',[show,invite]);
  await assert.rejects(db.query("insert into setlist_items(setlist_id,item_type,content,order_index) values ($1,'divider','Test',1)",[show]),/row-level security/);
  await login(a);
  const fresh=await value('select create_setlist_invite($1) v',[show]);
  await login(b);
  await db.query('select accept_setlist_invite($1,$2)',[show,fresh]);
  await db.query("insert into setlist_items(setlist_id,item_type,content,order_index) values ($1,'divider','Test',1)",[show]);
  await assert.rejects(make(),/FREE_SETLIST/);
  await assert.rejects(db.query('select create_setlist_invite($1)',[show]),/Owner required/);
  await login(a);
  await db.query('delete from setlists where id=$1',[show]);await make();
  await exec("insert into songs(title) select 'Manual' from generate_series(1,10);reset role;set role service_role");
  await assert.rejects(download(),/10 músicas/);
  await login(a);
  assert.equal(await value('select download_balance() v'),5);
  await exec('delete from songs;reset role;set role service_role');
  const request=randomUUID(),id=await download(request);
  assert.equal(await download(request),id);
  for(let i=0;i<4;i++)await download();
  await db.query('delete from songs where id=$1',[id]);
  await assert.rejects(download(),/FREE_DOWNLOADS/);
  await login(a);assert.equal(await value('select download_balance() v'),0);
  await exec('reset role');
  await db.query("insert into user_subscriptions(user_id,plan_type,status) values ($1,'base','active') on conflict(user_id) do update set plan_type='base',status='active'",[a]);
  await download();await login(a);await make();
  assert.equal(await value('select download_balance() v'),null);
  await exec("reset role;update user_subscriptions set status='canceled'");
  await assert.rejects(download(),/FREE_DOWNLOADS/);
 }finally{await db.close()}
});
