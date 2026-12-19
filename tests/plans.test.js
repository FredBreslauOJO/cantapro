import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSong,preview} from '../server/lyrics.js';
import {subscriptionPlan} from '../server/plans.js';
import {renewalProposal} from '../server/renewals.js';
import {interpolate} from '../src/lib/locale.js';
const prices={monthly:'new',base:'old1',pro:'old2'};
const subscription=id=>({id:'sub',status:'active',latest_invoice:{status:'paid'},items:{data:[
 {price:{id,currency:'brl',recurring:{interval:'month',interval_count:1}},quantity:1,current_period_end:4000000}
]}});
test('both legacy IDs and the new monthly ID enable the same plan',()=>{
 for(const id of Object.values(prices)){
  const sub=subscription(id);
  assert.equal(subscriptionPlan(sub,prices),'pro');
  sub.latest_invoice.status='open';
  assert.equal(subscriptionPlan(sub,prices),'free');
  sub.status='trialing';
  assert.equal(subscriptionPlan(sub,prices),'pro');
  sub.status='canceled';
  assert.equal(subscriptionPlan(sub,prices),'free');
 }
});
test('amount alone never grants access',()=>{
 assert.throws(()=>subscriptionPlan({...subscription('unknown'),amount_total:599},prices),/Unknown/);
});
test('renewal proposal respects notice, schedule and cancellation',()=>{
 const sub=subscription('old1');
 const run=notice=>renewalProposal(sub,prices,notice,2000000);
 assert.equal(run().reason,'notice_required');
 assert.equal(run(1800000).reason,'notice_required');
 const plan=run(1000000);
 assert.equal(plan.phases[1].start_date,4000000);
 assert.equal(plan.phases[1].items[0].price,'new');
 assert.equal(plan.phases[1].proration_behavior,'none');
 sub.schedule='existing';assert.equal(run(1000000).reason,'manual_review');
 sub.cancel_at_period_end=true;assert.equal(run(1000000).reason,'cancelling');
});
test('search only exposes an excerpt, imports retain timing and plain text',()=>{
 const track={id:5,trackName:'Example',artistName:'Band',syncedLyrics:'[00:01.25]A\n[00:05.00]B',plainLyrics:'x'.repeat(300)};
 assert.ok(preview(track).plainLyrics.length<300);
 assert.equal(buildSong(track,true).timecode_blocks[0].end_time,5);
 assert.equal(buildSong(track,false).timecode_blocks.length,0);
 assert.equal(buildSong(track,false).lyrics_text.length,300);
});
test('localized invitations preserve user content',()=>{
 assert.equal(interpolate('@ / @ / @','A@B','Song','URL'),'A@B / Song / URL');
 assert.equal(interpolate('mailto:app@canta.pro?body=@','x'),'mailto:app@canta.pro?body=x');
});
