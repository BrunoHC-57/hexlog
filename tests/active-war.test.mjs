import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,switchProfile} from '../state.mjs';
import {ACTIVE_WAR_URL,WAR_LAST_KEY,WAR_FOLLOW_KEY,readWarFollow,writeWarFollow,makeActiveWar} from '../active-war.mjs';
const store=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}};
test('follow ABLE is opt-out and the browser can persist or resume manual mode',()=>{
 const storage=store();
 assert.equal(readWarFollow(storage),true);
 writeWarFollow(storage,false);
 assert.equal(storage.getItem(WAR_FOLLOW_KEY),'manual');
 assert.equal(readWarFollow(storage),false);
 writeWarFollow(storage,true);
 assert.equal(readWarFollow(storage),true);
});
test('a remote war rollover uses the next profile but never renumbers historical records',async()=>{
 const old={id:'old',name:'Old',war:'143',faction:'colonial'};
 const state={...initial(),war:'143',projects:[old],diary:[{name:'Historical event',war:'142'}],depots:[{war:'143'}],stock:{salvage:55},profiles:{'colonial:144':{stock:{salvage:4}}}};
 const storage=store();
 const war=makeActiveWar({storage,fetcher:async(url,opt)=>{
  assert.equal(url,ACTIVE_WAR_URL);assert.equal(opt.credentials,'omit');
  return Response.json({warNumber:144});
 },onUpdate:({war})=>switchProfile(state,state.faction,war)});
 assert.deepEqual(await war.refresh(),{war:'144',status:'live'});
 assert.equal(state.war,'144');assert.equal(state.projects[0].war,'143');assert.equal(state.diary[0].war,'142');assert.equal(state.depots[0].war,'143');
 assert.equal(state.stock.salvage,4);assert.equal(state.profiles['colonial:143'].stock.salvage,55);
 assert.equal(storage.getItem(WAR_LAST_KEY),'144');
});
test('offline, malformed or older API replies leave the last confirmed war intact, and polling is rate-limited',async()=>{
 const storage=store();storage.setItem(WAR_LAST_KEY,'144');
 let fail=0,clock=0,count=0;
 const war=makeActiveWar({storage,now:()=>clock,fetcher:()=>{
  count++;
  if(fail===0)throw Error('offline');
  return Response.json({warNumber:fail===1?143:fail===2?'junk':145});
 }});
 assert.deepEqual(war.snapshot(),{war:'144',status:'cached'});
 assert.deepEqual(await war.refresh(),{war:'144',status:'unavailable'});
 await war.refresh();assert.equal(count,1);
 clock=60000;fail=1;assert.deepEqual(await war.refresh(),{war:'144',status:'unavailable'});
 clock+=60000;fail=2;assert.deepEqual(await war.refresh(),{war:'144',status:'unavailable'});
 clock+=60000;fail=3;assert.deepEqual(await war.refresh(),{war:'145',status:'live'});
});
