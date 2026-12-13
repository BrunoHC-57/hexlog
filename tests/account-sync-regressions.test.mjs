import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {initial} from '../state.mjs';
import {makeDrivePanel} from '../drive-panel.mjs';
import {projectForDrive,driveFingerprint} from '../drive-sync.mjs';
import {makeTabSession} from '../tab-session.mjs';
import {accountWorkspaceKey,workspaceStore,copyGuestProjects,copyLegacyAccountRows,legacyTransferCounts,workspaceDigest} from '../account-workspace.mjs';
const project=(id,done=false)=>({id,name:id,war:'143',faction:'colonial',items:{},target:{salvage:100},materials:{salvage:11},tasks:[{text:'Ficticia',done:false}],done});
const data=(...names)=>projectForDrive({...initial(),projects:names.map(n=>project(n))});
const record=(id,book,parent)=>({id,data:book,appProperties:{kind:'hexlog-sync-v1',...(parent?{parent}:{})}});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function harness({a=[],b=[],guest=['guest-1','guest-2'],missingIdentity=false,delayedWrite,remember=false,guestDiary=[],includeLegacy=false,shared=new Map(),skipGuestInit=false}={}){
 const map=shared,storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)},ns=scope=>workspaceStore(scope,storage,null);
 const guestStore=ns('guest'),views={a:ns(await accountWorkspaceKey('g-a',webcrypto)),b:ns(await accountWorkspaceKey('g-b',webcrypto))};
 if(!skipGuestInit)await guestStore.transact(n=>{n.projects=guest.map(v=>project(v));n.diary=guestDiary;});
 const heads={},clean={},cloud={a,b},writes=[];
 let cached=null,authCount=0,failIdentity=null,failList=null,editing=false;
 const tabSession=remember?{read:()=>cached,write:x=>{cached=x;},clear:()=>{cached=null;}}:undefined;let active=guestStore,dlg,selected='a',viewOnly=false,marks=[],legacyMarks=[];
 const doc={querySelector(q){return q==='#hx-drive-dialog'||(q==='#hx-drive-dialog[open]'&&dlg?.open)?dlg:null;},
  createElement(){return {open:false,close(){this.open=false;},remove(){if(dlg===this)dlg=null;},showModal(){this.open=true;},setAttribute(){},querySelector(q){return q==='[data-temporary-drive]'?{checked:viewOnly}:{remove(){}};},querySelectorAll(selector){return selector.includes('section')?legacyMarks.map(k=>({dataset:{copyGuestSection:k}})):marks.map(i=>({dataset:{copyIndex:i}}));}};},
  body:{append(v){dlg=v;}}};
 const panel=makeDrivePanel({tabSession,mayPull:()=>!editing,guestLegacyCounts:includeLegacy?legacyTransferCounts:undefined,digest:s=>workspaceDigest(s,webcrypto),
  readClean:()=>clean[active.scope],writeClean:(id,fp)=>{const scope=active.scope;void workspaceDigest(fp,webcrypto).then(hash=>{clean[scope]={id,hash};});},
  document:doc,getSnapshot:()=>active.read(),guestSnapshot:()=>guestStore.read(),
  enterCachedWorkspace:scope=>{const target=Object.values(views).find(x=>x.scope===scope);if(!target)throw Error('No hay libreta local.');active=target;},
  enterWorkspace:async(id,valid,expected)=>{if(!valid())return false;if(!id)throw Error('No hay identificador.');const target=views[id.slice(-1)];if(expected&&expected!==target.scope)throw Object.assign(Error('La cuenta no coincide.'),{code:'identity'});active=target;return active.scope;},leaveWorkspace:()=>{active=guestStore;},
  readHead:()=>heads[active.scope],rememberHead:id=>{heads[active.scope]=id;},
  readPause:()=>active.read().state._hexlogDrivePause??null,
  releasePause:marker=>active.transact(n=>{assert.equal(n._hexlogDrivePause,marker);delete n._hexlogDrivePause;}),
  saveCloud:async(fn,expectedRaw)=>{const target=active;if(delayedWrite)await delayedWrite();await target.transact(fn,{expectedRaw});return true;},
  copySelected:async(ids,raw,keys=[])=>{const g=guestStore.read();assert.equal(raw,g.raw);await active.transact(n=>{if(ids.length)copyGuestProjects(n,g.state,ids);if(keys.length)copyLegacyAccountRows(n,g.state,keys);});panel.schedule();return true;},
  loadAuth:async()=>({}),authorize:async()=>{authCount++;return {token:selected,expires:Date.now()+60_000};},clientId:'example.apps.googleusercontent.com',
  client:({token})=>({account:async()=>{if(failIdentity)throw failIdentity;return {permissionId:missingIdentity?'':'g-'+token,avatar:{email:token+'@example.test'}};},
   profile:async()=>({email:token+'@example.test'}),
   list:async()=>{if(failList)throw failList;return cloud[token];},read:async f=>f,
   append:async(book,parent)=>{
    const stored=record(token+'-'+(cloud[token].length+1),book,parent);cloud[token].push(stored);writes.push({token,book});return stored;
   },remove:async()=>{}})});
 return {panel,views,guestStore,writes,cloud,heads,choose:acc=>{selected=acc;},mode:value=>{viewOnly=value;},marks:indices=>{marks=indices;},sections:keys=>{legacyMarks=keys;},dialog:()=>dlg,active:()=>active,cached:()=>cached,authCount:()=>authCount,
  restored:(token='a',scope=views.a.scope)=>{cached={token,workspace:scope,expires:Date.now()+60_000};},
  identityError:e=>{failIdentity=e;},listError:e=>{failList=e;},editing:value=>{editing=value;},
  connect:async()=>{await panel.action('begin');await panel.action('authorize');}};
}
test('first login hydrates only the chosen account and cancel leaves the guest unchanged',async()=>{
 const qa=await harness({a:[record('remote-a',data('remote A'))],b:[record('remote-b',data('remote B'))]});
 const guestBefore=qa.guestStore.raw();
 try{
  await qa.connect();
  assert.equal(qa.active(),qa.views.a);
  assert.match(qa.dialog().innerHTML,/guest-1/);
  assert.doesNotMatch(qa.dialog().innerHTML,/checked/);
  await qa.panel.action('close');
  assert.equal(qa.views.a.read().state.projects[0].name,'remote A');
  assert.equal(qa.views.b.raw(),null);
  assert.equal(qa.guestStore.raw(),guestBefore);
  assert.equal(qa.writes.length,0);
  qa.choose('b');await qa.panel.action('switch');await qa.panel.action('authorize');
  assert.equal(qa.views.b.read().state.projects[0].name,'remote B');
  assert.equal(qa.views.a.read().state.projects[0].name,'remote A');
  assert.equal(qa.guestStore.raw(),guestBefore);
 }finally{await qa.panel.action('disconnect');}
 assert.equal(qa.active(),qa.guestStore);
});
test('temporary consultation never creates or activates a local Google workspace',async()=>{
 const qa=await harness({a:[record('remote-a',data('remote A'))]});
 try{
  await qa.panel.action('begin');
  assert.match(qa.dialog().innerHTML,/data-temporary-drive><span><strong>Modo solo lectura/);
  assert.match(qa.dialog().innerHTML,/Consulta un resumen de la copia de Drive, sin editarlo ni descargar la libreta/);
  qa.mode(true); await qa.panel.action('authorize');
  assert.equal(qa.active(),qa.guestStore);
  assert.equal(qa.panel.connected(),false);
  assert.equal(qa.panel.accountStatus().mode,'temporary');
  assert.match(qa.dialog().innerHTML,/remote A/);
  for(const action of ['copy-guest','pull','first','now','erase'])await qa.panel.action(action);
  assert.equal(qa.views.a.raw(),null);assert.equal(qa.writes.length,0);
 }finally{await qa.panel.action('disconnect');}
});
test('identity failure keeps the browser on its original guest notebook',async()=>{
 const qa=await harness({missingIdentity:true,a:[record('remote-a',data('remote A'))]});
 const before=qa.guestStore.raw();
 try{await qa.connect();assert.equal(qa.active(),qa.guestStore);assert.equal(qa.panel.connected(),false);assert.equal(qa.guestStore.raw(),before);assert.equal(qa.views.a.raw(),null);}
 finally{await qa.panel.action('disconnect');}
});
test('only one selected guest project is uploaded to the active account with its progress',async()=>{
 const qa=await harness({a:[record('remote-a',data('remote A'))],b:[record('remote-b',data('remote B'))]});
 const before=qa.guestStore.raw();
 try{
  await qa.connect();qa.marks([1]);await qa.panel.action('copy-guest-confirm');await delay(1750);
  assert.equal(qa.writes.length,1);assert.equal(qa.writes[0].token,'a');
  assert.deepEqual(qa.writes[0].book.projects.map(p=>p.name),['remote A','guest-2']);
  assert.deepEqual(qa.writes[0].book.projects[1].materials,{salvage:11});
  assert.equal(qa.guestStore.raw(),before);
  await qa.panel.action('copy-guest');assert.doesNotMatch(qa.dialog().innerHTML,/guest-2/);
 }finally{await qa.panel.action('disconnect');}
});
test('resuming a known unchanged Drive copy offers explicit recovery but never uploads automatically',async()=>{
 const qa=await harness({a:[record('remote-a',data('remote A'))],guest:[]});
 try{
  await qa.connect();await qa.panel.action('disconnect');
  await qa.views.a.transact(n=>n.projects.push(project('local A')));
  await qa.connect();
  assert.match(qa.panel.html(),/Subir mis cambios locales/);assert.equal(qa.writes.length,0);
  await qa.panel.action('review-upload');await qa.panel.action('now');
  assert.equal(qa.writes.length,1);assert.equal(qa.writes[0].book.projects.at(-1).name,'local A');
 }finally{await qa.panel.action('disconnect');}
});
test('a change from another device after explicit recovery review preserves both sides',async()=>{
 const qa=await harness({a:[record('remote-a',data('remote A'))],guest:[]});
 try{
  await qa.connect();await qa.panel.action('disconnect');
  await qa.views.a.transact(n=>n.projects.push(project('local A')));
  await qa.connect();await qa.panel.action('review-upload');
  qa.cloud.a.push(record('remote-a-next',data('other device'),'remote-a'));
  await qa.panel.action('now');
  assert.equal(qa.writes.length,0);
  assert.equal(qa.views.a.read().state.projects.at(-1).name,'local A');
  assert.equal(qa.cloud.a.at(-1).data.projects[0].name,'other device');
 }finally{await qa.panel.action('disconnect');}
});
test('pausing after a synced state cancels its scheduled write and exposes explicit resume',async()=>{
 const qa=await harness({a:[record('remote-a',data('remote A'))],guest:[]});
 try{
  await qa.connect();
  await qa.views.a.transact(n=>n.projects.push(project('normal edit')));
  qa.panel.schedule();qa.panel.pause();
  await qa.views.a.transact(n=>n.projects.push(project('local import')));
  qa.panel.schedule();await delay(1800);
  assert.equal(qa.writes.length,0);
  assert.match(qa.panel.html(),/Subir mis cambios locales/);
 }finally{await qa.panel.action('disconnect');}
});
test('logout before a queued restoration commit keeps both local workspaces intact',async()=>{
 let unblock,reached;
 const ready=new Promise(r=>{reached=r;}),paused=new Promise(r=>{unblock=r;});
 const qa=await harness({a:[record('remote-a',data('remote A'))],guest:[],delayedWrite:async()=>{reached();await paused;}});
 const guestBefore=qa.guestStore.raw();
 const attempt=qa.connect();await ready;
 await qa.panel.action('disconnect');
 unblock();await attempt;
 assert.equal(qa.active(),qa.guestStore);
 assert.equal(qa.guestStore.raw(),guestBefore);assert.equal(qa.views.a.raw(),null);assert.equal(qa.writes.length,0);
});
test('a same-account storage change with the durable import marker does not upload despite a previously queued save',async()=>{
 const qa=await harness({a:[record('remote-a',data('remote A'))],guest:[]});
 try{
  await qa.connect();
  await qa.views.a.transact(n=>n.projects.push(project('earlier normal edit')));
  qa.panel.schedule();
  await qa.views.a.transact(n=>{n._hexlogDrivePause='import-in-another-tab';n.projects.push(project('local import'));});
  await delay(1775);
  assert.equal(qa.writes.length,0);
  assert.match(qa.panel.html(),/Subir mis cambios locales/);
  await qa.panel.action('request-logout');
  assert.match(qa.dialog().innerHTML,/cambios pendientes/);
  await qa.panel.action('close');
  await qa.panel.action('review-upload');await qa.panel.action('now');
  assert.equal(qa.writes.length,1);
  assert.equal(qa.writes[0].book.projects.at(-1).name,'local import');
  assert.equal(qa.views.a.read().state._hexlogDrivePause,undefined);
  assert.doesNotMatch(JSON.stringify(qa.writes[0].book),/import-in-another-tab/);
 }finally{await qa.panel.action('disconnect');}
});

test('tab token expires and is cleared by logout; it contains no email, refresh token or Google identity',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 let now=10000;
 const a=makeTabSession(()=>storage,()=>now),b=makeTabSession(()=>storage,()=>now);
 a.write({token:'fictitious',expires:25000,email:'private@example.test',permissionId:'private-id',refresh_token:'no'});
 assert.deepEqual(b.read(),{token:'fictitious',expires:25000});
 assert.doesNotMatch([...map.values()].join(''),/example|private|refresh/);
 now=20001;assert.equal(a.read(),null);assert.equal(map.size,0);
 a.write({token:'another',expires:40000});b.clear();assert.equal(a.read(),null);
});

test('same-account newer Drive version refreshes clean local projects, diary and depots without manual import',async()=>{
 const qa=await harness({a:[record('remote-a',data('first'))],guest:[]});
 try{
  await qa.connect();
  const pile={war:'143',faction:'colonial',location:'QA norte',stockpile:'QA pile',visibility:'public',depotType:'storage'};
  qa.cloud.a.push(record('remote-next',{...data('fresh'),depotPiles:[pile],diary:[{id:'d',type:'built',war:'143',name:'QA log',quantity:1,at:'2026-12-11T00:00:00Z'}]},'remote-a'));
  await qa.panel.refreshVisible();
  const s=qa.active().read().state;
  assert.equal(s.projects[0].name,'fresh');
  assert.equal(s.diary[0].name,'QA log');
  assert.equal(s.depotPiles[0].location,'QA norte');
  assert.equal(qa.writes.length,0);
 }finally{await qa.panel.action('disconnect');}
});

test('dirty local state is never replaced by a remote update during automatic refresh',async()=>{
 const qa=await harness({a:[record('remote-a',data('first'))],guest:[]});
 try{
  await qa.connect();
  await qa.views.a.transact(n=>n.projects.push(project('local dirty')));
  qa.cloud.a.push(record('remote-next',data('fresh elsewhere'),'remote-a'));
  await qa.panel.refreshVisible();
  assert.equal(qa.active().read().state.projects.at(-1).name,'local dirty');
  assert.equal(qa.writes.length,0);
  assert.match(qa.panel.html(),/no se han mezclado/i);
 }finally{await qa.panel.action('disconnect');}
});

test('initial cloud copy is automatic for opted-in account and contains its diary, not the guest projects',async()=>{
 const qa=await harness({remember:true});
 try{
  await qa.connect();await qa.panel.action('close');
  assert.ok(qa.cached());assert.equal(qa.authCount(),1);
  await qa.active().transact(n=>n.diary.push({id:'d',type:'built',war:'143',name:'QA account only',quantity:1,at:'2026-12-11T00:00:00Z'}));
  qa.panel.schedule();await delay(1750);
  assert.equal(qa.writes.length,1);
  assert.equal(qa.writes[0].book.diary[0].name,'QA account only');
  assert.equal(qa.writes[0].book.projects.length,0);
 }finally{await qa.panel.action('disconnect');}
 assert.equal(qa.cached(),null);
});

test('reload opens the previously verified local notebook even while Google is temporarily unavailable',async()=>{
 const qa=await harness({remember:true,guest:['guest-only'],a:[record('remote-a',data('old cloud'))]});
 try{
  await qa.views.a.transact(n=>n.projects.push(project('cached account only')));
  qa.restored();
  qa.identityError(Object.assign(Error('Red de prueba no disponible'),{code:'network'}));
  await qa.panel.restoreTab();
  assert.equal(qa.active(),qa.views.a);
  assert.equal(qa.panel.connected(),true);
  assert.match(qa.panel.accountStatus().label,/Drive pendiente/);
  assert.equal(qa.authCount(),0);
  assert.equal(qa.active().read().state.projects[0].name,'cached account only');
  assert.equal(qa.writes.length,0);
  qa.identityError(null);
  await qa.panel.refreshVisible();
  assert.match(qa.panel.html(),/no se han mezclado/i);
  assert.equal(qa.authCount(),0);
  assert.ok(qa.cached());
 }finally{await qa.panel.action('disconnect');}
});

test('verified tab does not get discarded if listing Drive fails, and does not upload until listing works',async()=>{
 const qa=await harness({remember:true,guest:[]});
 try{
  qa.listError(Object.assign(Error('Drive temporalmente no disponible'),{code:'network'}));
  await qa.connect();
  assert.equal(qa.active(),qa.views.a);
  assert.equal(qa.cached().workspace,qa.views.a.scope);
  await qa.views.a.transact(n=>n.projects.push(project('draft')));
  qa.panel.schedule();assert.equal(qa.writes.length,0);
  qa.listError(null);await qa.panel.refreshVisible();
  assert.equal(qa.writes.length,1);
 }finally{await qa.panel.action('disconnect');}
});

test('a credentials mismatch or expiration is never allowed to sync the cached workspace',async()=>{
 const qa=await harness({remember:true,guest:[]});
 try{
  await qa.views.a.transact(n=>n.projects.push(project('private A')));
  qa.restored('b',qa.views.a.scope);
  await qa.panel.restoreTab();
  assert.equal(qa.active(),qa.guestStore);
  assert.equal(qa.cached(),null);
  assert.equal(qa.views.a.read().state.projects[0].name,'private A');
  assert.equal(qa.views.b.raw(),null);
  assert.equal(qa.writes.length,0);
  qa.restored();
  qa.identityError(Object.assign(Error('Permiso caducado'),{code:'expired'}));
  await qa.panel.restoreTab();
  assert.equal(qa.active(),qa.guestStore);
  assert.equal(qa.panel.accountStatus().mode,'expired');
  assert.equal(qa.cached(),null);
 }finally{await qa.panel.action('disconnect');}
});

test('tab storage detects blocked writes and stores only validated account scope metadata',()=>{
 const blocked=makeTabSession(()=>({getItem(){throw Error('blocked');},setItem(){throw Error('blocked');}}));
 assert.equal(blocked.read(),null);
 assert.equal(blocked.status(),'blocked');
 assert.equal(blocked.write({token:'fictitious',expires:Date.now()+60000}),false);
 let item;
 const usable=makeTabSession(()=>({setItem:(k,value)=>{item=value;},getItem:()=>item,removeItem:()=>{item=null;}}));
 const validScope='a'.repeat(64);
 assert.equal(usable.write({token:'fake',expires:Date.now()+60_000,workspace:validScope,email:'not-saved@example.test'}),true);
 assert.equal(usable.read().workspace,validScope);
 assert.doesNotMatch(item,/example/);
});

test('existing device preferences do not block the first download of all account sections',async()=>{
 const depot={war:'143',faction:'colonial',location:'QA North',stockpile:'Port',visibility:'public',depotType:'storage'};
 const diary={id:'cloud-diary',type:'built',war:'143',name:'Cloud entry',quantity:1,at:'2026-12-11T00:00:00Z'};
 const qa=await harness({a:[record('remote-a',{...data('Cloud project'),depotPiles:[depot],diary:[diary]})],guest:[]});
 try{
  await qa.views.a.transact(n=>{n.faction='warden';n.factionChosen=true;n.war='144';});
  assert.notEqual(qa.views.a.raw(),null);
  await qa.connect();
  const actual=qa.active().read().state;
  assert.equal(actual.faction,'warden');
  assert.equal(actual.war,'144');
  assert.equal(actual.projects[0].name,'Cloud project');
  assert.equal(actual.diary[0].name,'Cloud entry');
  assert.equal(actual.depotPiles[0].location,'QA North');
  assert.equal(qa.writes.length,0);
  assert.match(qa.panel.html(),/En Drive: <strong>1 proyecto/);
 }finally{await qa.panel.action('disconnect');}
});

test('legacy diary is offered on entry even without guest projects; it is copied only if selected',async()=>{
 const entry={id:'guest-diary',type:'stolen',war:'143',name:'Guest diary',quantity:1,at:'2026-12-11T00:00:00Z'};
 const qa=await harness({a:[record('remote-a',data('Cloud project'))],guest:[],guestDiary:[entry],includeLegacy:true});
 try{
  await qa.connect();
  assert.match(qa.dialog().innerHTML,/Diario de invitado \(1\)/);
  assert.equal(qa.active().read().state.diary.length,0);
  assert.equal(qa.writes.length,0);
  qa.sections(['diary']);await qa.panel.action('copy-guest-confirm');
  assert.equal(qa.active().read().state.diary[0].id,'guest-diary');
  assert.equal(qa.guestStore.read().state.diary[0].name,'Guest diary');
  await qa.panel.action('copy-guest');
  assert.match(qa.dialog().innerHTML,/No hay datos nuevos/);
 }finally{await qa.panel.action('disconnect');}
});

test('reconnect sends unpaused edits automatically if the same known Drive revision is still current',async()=>{
 const qa=await harness({a:[record('remote-a',data('first'))],guest:[],remember:true});
 try{
  await qa.connect();
  await qa.panel.action('disconnect');
  await qa.views.a.transact(n=>n.projects.push(project('cambio pendiente')));
  await qa.connect();
  assert.doesNotMatch(qa.panel.html(),/Subir mis cambios locales/);
  await delay(1775);
  assert.equal(qa.writes.length,1);
  assert.equal(qa.writes[0].book.projects.at(-1).name,'cambio pendiente');
 }finally{await qa.panel.action('disconnect');}
});

test('same-revision reconnect does not send an intentionally local-only import',async()=>{
 const qa=await harness({a:[record('remote-a',data('first'))],guest:[],remember:true});
 try{
  await qa.connect();await qa.panel.action('disconnect');
  await qa.views.a.transact(n=>{n._hexlogDrivePause='keep-local';n.projects.push(project('no enviar'));});
  await qa.connect();
  assert.match(qa.panel.html(),/Importación local|Sincronización pausada/);
  await qa.panel.refreshVisible();await delay(1775);
  assert.equal(qa.writes.length,0);
 }finally{await qa.panel.action('disconnect');}
});

test('an automatic foreground update waits for the current form, then downloads without a manual button',async()=>{
 const qa=await harness({a:[record('remote-a',data('first'))],guest:[],remember:true});
 try{
  await qa.connect();
  qa.cloud.a.push(record('remote-next',data('fresh elsewhere'),'remote-a'));
  qa.editing(true);await qa.panel.refreshVisible();
  assert.equal(qa.active().read().state.projects[0].name,'first');
  qa.editing(false);await qa.panel.refreshVisible();
  assert.equal(qa.active().read().state.projects[0].name,'fresh elsewhere');
  assert.equal(qa.writes.length,0);
 }finally{await qa.panel.action('disconnect');}
});


test('two active tabs with the same browser storage never send each other’s separate notebooks',async()=>{
 const shared=new Map();
 const a=[record('original-a',data('alpha initial'))], b=[record('original-b',data('beta initial'))];
 const first=await harness({a,b,shared,guest:['guest unchanged'],remember:true});
 const second=await harness({a,b,shared,skipGuestInit:true,remember:true});
 const before=first.guestStore.raw();
 try{
  await first.connect();first.panel.close();
  second.choose('b');await second.connect();second.panel.close();
  await Promise.all([
   first.active().transact(n=>n.projects.push(project('alpha edit'))),
   second.active().transact(n=>n.projects.push(project('beta edit')))
  ]);
  first.panel.schedule();second.panel.schedule();
  await delay(1750);
  assert.deepEqual(first.writes.map(w=>[w.token,w.book.projects.map(p=>p.name)]),[['a',['alpha initial','alpha edit']]]);
  assert.deepEqual(second.writes.map(w=>[w.token,w.book.projects.map(p=>p.name)]),[['b',['beta initial','beta edit']]]);
  await first.panel.action('disconnect');
  assert.equal(first.active(),first.guestStore);
  assert.equal(second.active(),second.views.b);
  assert.equal(first.guestStore.raw(),before);
  await first.connect();first.panel.close();
  assert.deepEqual(first.active().read().state.projects.map(p=>p.name),['alpha initial','alpha edit']);
  assert.equal(first.writes.length,1);
 }finally{await first.panel.action('disconnect');await second.panel.action('disconnect');}
});

test('temporary view retains the guest and pre-existing account cache and ignores edit actions',async()=>{
 const qa=await harness({a:[record('remote-a',data('summary only'))],remember:true});
 await qa.views.a.transact(n=>n.projects.push(project('private cache')));
 const accountBefore=qa.views.a.raw(),guestBefore=qa.guestStore.raw();
 try{
  qa.mode(true);
  await qa.connect();
  assert.match(qa.dialog().innerHTML,/summary only/);
  assert.doesNotMatch(qa.dialog().innerHTML,/private cache/);
  for(const action of ['copy-guest','copy-guest-confirm','pull','pull-confirm','first-confirm','now','erase-confirm','export:0'])await qa.panel.action(action);
  await qa.panel.refreshVisible();
  assert.equal(qa.active(),qa.guestStore);
  assert.equal(qa.views.a.raw(),accountBefore);
  assert.equal(qa.guestStore.raw(),guestBefore);
  assert.equal(qa.cached(),null);
  assert.deepEqual(qa.writes,[]);
 }finally{await qa.panel.action('disconnect');}
});

test('a pending offline edit survives failures; reconnect does not overwrite or upload over a remote edit',async()=>{
 const qa=await harness({a:[record('remote-a',data('shared base'))],guest:[],remember:true});
 try{
  await qa.connect();
  await qa.active().transact(n=>n.projects.push(project('offline work')));
  qa.listError(Object.assign(new Error('Offline ficticio'),{code:'network'}));
  await qa.panel.refreshVisible();
  assert.equal(qa.writes.length,0);
  assert.deepEqual(qa.active().read().state.projects.map(p=>p.name),['shared base','offline work']);
  qa.listError(null);
  qa.cloud.a.push(record('remote-a2',data('other device edits'),'remote-a'));
  await qa.panel.action('disconnect');
  await qa.connect();
  assert.deepEqual(qa.active().read().state.projects.map(p=>p.name),['shared base','offline work']);
  assert.deepEqual(qa.cloud.a.at(-1).data.projects.map(p=>p.name),['other device edits']);
  assert.equal(qa.writes.length,0);
 }finally{await qa.panel.action('disconnect');}
});
