import test from 'node:test';
import assert from 'node:assert/strict';
import {initial} from '../state.mjs';
import {makeDrivePanel} from '../drive-panel.mjs';
import {driveClient,driveHeads,driveOldCopies,projectForDrive,driveFingerprint,driveArchives} from '../drive-sync.mjs';
import {planRecovery,recover} from '../drive-recovery.mjs';
const project=(id,name=id)=>({id,name,war:'143',faction:'colonial',items:{}});
const depot=(id,quantity)=>({id,quantity,war:'143',faction:'colonial',location:'A',stockpile:'prueba',visibility:'private',item:'salvage',unit:'unit'});
const diary={id:'d1',world:'ABLE',war:'143',name:'prueba',quantity:1,type:'built',at:1};
const state=(projects,extras={})=>({...initial(),projects,...extras});
const left=projectForDrive(state([project('left'),project('same','Left')],{depots:[depot('dep1',2)]}));
const right=projectForDrive(state([project('right'),project('same','Right')],{depots:[depot('dep2',5)],diary:[diary]}));
const local=projectForDrive(state([project('local')],{depotPiles:[{war:'143',faction:'colonial',location:'A',stockpile:'local',visibility:'private',code:'never sent'}]}));
const f=(id,data,parent,retired=[])=>({id,data,appProperties:{kind:'hexlog-sync-v1',...(parent?{parent}:{}),...Object.fromEntries(retired.map((v,i)=>['retired'+i,v]))}});
const branch1=f('b1',left,'parent'),branch2=f('b2',right,'parent');
const bookPlan=()=>planRecovery([local,left,right].map(data=>({data})));

test('additive recovery needs an explicit choice for each edited row; same stock and same IDs are never doubled',()=>{
 const plan=bookPlan();
 assert.deepEqual(plan.conflicts.map(c=>c.kind),['projects','depots']);
 assert.throws(()=>recover(plan,[0]),/missing_choice/);
 const saved=recover(plan,[1,0]);
 assert.deepEqual(saved.projects.map(p=>p.name),['local','left','Right','right']);
 assert.equal(saved.depots.length,1);assert.equal(saved.depots[0].quantity,2);
 assert.equal(saved.diary[0].id,'d1');assert.equal(saved.depotPiles[0].stockpile,'local');
 assert.doesNotMatch(JSON.stringify(saved),/never sent/);
});
test('multi-head recovery creates a new copy, rejects stale heads and marks preserved branches in descendants',async()=>{
 const files=[f('parent',local),branch1,branch2];let writes=0,deleted=0;
 const api=driveClient({token:'test-only',expires:Date.now()+60000},{fetcher:async(url,request)=>{
  if(request.method==='DELETE'){deleted++;throw Error();}
  if(request.method!=='POST')return Response.json({files});
  const header=JSON.parse(request.body.split('\r\n')[3]);
  const out={id:'new'+(++writes),appProperties:header.appProperties};
  files.push(out);return Response.json(out);
 }});
 const saved=recover(bookPlan(),[0,1]);
 await assert.rejects(api.append(saved,'b1'),e=>e.code==='conflict');
 await assert.rejects(api.append(saved,'b1',{recoverHeads:['b1','changed']}),e=>e.code==='conflict');
 assert.equal(writes,0);
 const merged=await api.append(saved,'b1',{recoverHeads:['b2','b1']});
 assert.deepEqual(driveArchives(merged),['b1','b2']);
 assert.deepEqual(driveHeads(files).map(x=>x.id),[merged.id]);
 const child=await api.append(saved,merged.id);
 const later=await api.append(saved,child.id);
 assert.deepEqual(driveHeads(files).map(x=>x.id),[later.id]);
 assert.deepEqual(driveArchives(later),['b1','b2']);
 assert(!driveOldCopies(files,later).some(x=>['b1','b2'].includes(x.id)));
 assert.equal(deleted,0);
});
function device(files,body){
 let current=state(body.projects,body), dlg, selectors=[];const uploads=[],downloads=[];
 const doc={
  querySelector(q){return q==='#hx-drive-dialog'||(q==='#hx-drive-dialog[open]'&&dlg?.open)?dlg:null;},
  createElement(){return {open:false,close(){this.open=false;},remove(){if(dlg===this)dlg=null;},showModal(){this.open=true;},setAttribute(){},querySelector(){return {};},querySelectorAll(){return selectors.map((n,i)=>({dataset:{recoverIndex:i},value:n}));}};},
  body:{append(v){dlg=v;}}
 };
 const snapshot=()=>({state:current,raw:JSON.stringify(current)});
 const panel=makeDrivePanel({document:doc,getSnapshot:snapshot,download:(text,name)=>downloads.push({data:JSON.parse(text),name}),
  clientId:'example.apps.googleusercontent.com',loadAuth:async()=>({}),authorize:async()=>({token:'fixture',expires:Date.now()+60000}),
  client:()=>({list:async()=>files,read:async f=>f,append:async(v,parent,opts)=>{
   const stored=f('merge'+uploads.length,v,parent,opts.recoverHeads);uploads.push(stored);files.push(stored);return stored;
  },remove:async()=>assert.fail('never remove in recovery')}),
  saveCloud:async(fn,expected)=>{assert.equal(expected,snapshot().raw);current=fn(JSON.parse(expected));return true;}});
 return {panel,uploads,downloads,snapshot,dialog:()=>dlg,select:rows=>{selectors=rows;},connect:async()=>{await panel.action('begin');await panel.action('authorize');}};
}
test('PC keeps a local notebook backup; another device catches up only when it has an identical resolved branch',async()=>{
 const files=[f('parent',local),branch1,branch2];
 const pc=device(files,local),mobile=device(files,right),dirty=device(files,projectForDrive(state([project('only mobile local')])));
 try{
  await pc.connect();await mobile.connect();
  assert.match(pc.panel.html(),/Comparar y recuperar/);
  await pc.panel.action('export-local');
  assert.equal(pc.downloads[0].data.projects[0].name,'local');
  assert.equal(pc.downloads[0].data.depotPiles[0].stockpile,'local');
  await pc.panel.action('compare');
  assert.match(pc.dialog().innerHTML,/Este dispositivo/);
  await pc.panel.action('recover-confirm');
  assert.equal(pc.uploads.length,0);
  pc.select([1,1]);
  await pc.panel.action('recover-confirm');
  assert.equal(pc.uploads.length,1);
  assert.equal(files.length,4);
  const merged=pc.uploads[0];
  assert.equal(driveFingerprint(projectForDrive(pc.snapshot().state)),driveFingerprint(merged.data));
  await mobile.panel.action('check');
  assert.equal(driveFingerprint(projectForDrive(mobile.snapshot().state)),driveFingerprint(merged.data));
  await dirty.connect();
  assert.match(dirty.panel.html(),/Comparar y recuperar/);
  assert.equal(dirty.snapshot().state.projects[0].name,'only mobile local');
  assert.equal(dirty.uploads.length,0);
 }finally{for(const dev of [pc,mobile,dirty])await dev.panel.action('disconnect');}
});
test('a change in Drive after opening the comparison blocks recovery without deleting or uploading', async()=>{
 const files=[f('parent',local),branch1,branch2];
 const pc=device(files,local);
 try{
  await pc.connect();await pc.panel.action('compare');pc.select([0,0]);
  files.push(f('new-from-other-device',right,'b2'));
  await pc.panel.action('recover-confirm');
  assert.equal(pc.uploads.length,0);
  assert.equal(pc.snapshot().state.projects[0].name,'local');
  assert.equal(files.length,4);
 }finally{await pc.panel.action('disconnect');}
});
