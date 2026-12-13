import test from 'node:test';
import assert from 'node:assert/strict';
import {initial} from '../state.mjs';
import {DRIVE_SCOPE,DRIVE_LIMIT,driveReady,authorizeDrive,driveAvatar,driveClient,driveFingerprint,driveHeads,driveOldCopies,driveStatus,projectForDrive,normalizedDriveData,applyDriveData} from '../drive-sync.mjs';
import {makeDrivePanel} from '../drive-panel.mjs';

const data=name=>{const s=initial();s.projects=[{id:'p1',war:'143',faction:'colonial',name,tasks:[{text:'materiales',done:false,code:'not sent'}],items:{}}];return projectForDrive(s);};
const f=(id,parent,dataValue=data(id),size=200)=>({id,appProperties:{kind:'hexlog-sync-v1',...(parent?{parent}:{})},size:String(size),data:dataValue});
const session={token:'dummy-RAM-token',expires:Date.now()+60_000};
const response=(body,status=200)=>new Response(body===undefined?null:JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});

test('Drive export only includes the notebook and strips private fields',()=>{
 const state=initial();Object.assign(state,data('Prueba'),{pins:[{name:'pin'}],stock:{salvage:11},profile:{email:'test@example.test'},draft:{lines:[1]},code:'123456'});
 state.depotPiles=[{war:'143',faction:'colonial',location:'A',stockpile:'nombre',visibility:'private',code:'never sent'}];
 state.diary=[{id:'d',type:'built',war:'143',name:'Test',quantity:1,notes:'fictional notes',email:'test@example.test'}];
 const sent=projectForDrive(state), json=JSON.stringify(sent);
 assert.doesNotMatch(json,/never sent|not sent|example\.test|123456|pin|"draft"|"stock"/);
 assert.equal(sent.diary[0].notes,'fictional notes');
 assert.equal(sent.depotPiles[0].stockpile,'nombre');
 assert.equal(sent.projects[0].name,'Prueba');
 const next=applyDriveData({...initial(),faction:'warden',war:'144',pins:[{name:'pin local'}]},sent);
 assert.equal(next.faction,'warden');assert.equal(next.war,'144');assert.equal(next.pins[0].name,'pin local');
 assert.deepEqual(normalizedDriveData(sent),sent);
 assert.throws(()=>normalizedDriveData({projects:[]}));
});

test('two differing books never upload on connect; online divergence preserves both',()=>{
 const a=data('a'),b=data('b'),c=data('c'),start=initial(),empty=projectForDrive(start);
 const v1=f('v1',null,a), v2=f('v2','v1',b);
 assert.equal(driveStatus(empty,[],null),'empty');
 assert.equal(driveStatus(a,[],null),'first-upload');
 assert.equal(driveStatus(a,[v2],null),'review');
 assert.equal(driveStatus(empty,[v2],null),'download');
 assert.equal(driveStatus(b,[v2],null),'synced');
 const baseline={id:'v1',fingerprint:driveFingerprint(a)};
 assert.equal(driveStatus(a,[v2],baseline),'download');
 assert.equal(driveStatus(c,[v1],baseline),'upload');
 assert.equal(driveStatus(c,[v2],baseline),'review');
 assert.equal(driveStatus(c,[v2,f('v3','v1',c)],baseline),'conflict');
 assert.equal(driveStatus(a,[],baseline),'cloud-deleted');
});
test('retention keeps only confirmed ancestors, never a competing change',()=>{
 const all=[f('x0'),f('x1','x0'),f('x2','x1'),f('x3','x2')];
 assert.deepEqual(driveHeads(all).map(x=>x.id),['x3']);
 assert.deepEqual(driveOldCopies(all,all[3]).map(x=>x.id),['x0','x1']);
 assert.deepEqual(driveHeads([...all,f('x4','x2')]).map(x=>x.id),['x3','x4']);
});
test('only appdata access is requested; send no password or refresh token',async()=>{
 let options, popup;
 const oauth={initTokenClient(o){options=o;return {requestAccessToken(info){popup=info;queueMicrotask(()=>o.callback({scope:DRIVE_SCOPE,expires_in:3600,access_token:'test'}));}}}};
 const token=await authorizeDrive(oauth,'test.apps.googleusercontent.com');
 assert.equal(options.scope,DRIVE_SCOPE);
 assert.equal(options.include_granted_scopes,false);
 assert.equal(popup.prompt,'select_account');
 assert.deepEqual(Object.keys(token).sort(),['expires','token']);
 assert.equal(driveReady(''),false);
 await assert.rejects(authorizeDrive(oauth,''),/activado/);
 await assert.rejects(authorizeDrive({initTokenClient:o=>({requestAccessToken:()=>o.callback({error:'access_denied'})})},'test.apps.googleusercontent.com'),/no concedió/);
});

test('Drive REST append lists appDataFolder, guards against stale changes, and writes a new snapshot',async()=>{
 let log=[];
 const existing=f('v1');
 const api=driveClient(session,{fetcher:async(url,options)=>{
  log.push([url,options]);
  return options.method==='POST'?response(f('v2','v1')):response({files:[existing]});
 }});
 await assert.rejects(api.append(data('bruno'),'other'),err=>err.code==='conflict');
 assert.equal(log.length,1);
 assert.equal(new URL(log[0][0]).searchParams.get('spaces'),'appDataFolder');
 const result=await api.append(data('bruno'),'v1');
 assert.equal(result.id,'v2');
 assert.equal(log.at(-1)[1].method,'POST');
 assert.match(log.at(-1)[1].body,/"parents":\["appDataFolder"\]/);
 assert.match(log.at(-1)[1].body,/"parent":"v1"/);
 assert.equal(log.at(-1)[1].credentials,'omit');
});
test('full Drive, disconnected and app maximum never clear local data or upload automatically',async()=>{
 let writes=0;
 const source=data('local record');
 const api=driveClient(session,{fetcher:async(_,options)=>{
  if(options.method==='POST'){writes++;return response({error:{errors:[{reason:'storageQuotaExceeded'}]}},403);}
  return response({files:[]});
 }});
 await assert.rejects(api.append(source),err=>err.code==='full');
 assert.equal(writes,1);
 assert.equal(source.projects[0].name,'local record');
 const large=driveClient(session,{fetcher:async(_,options)=>{
  if(options.method==='POST')writes++;
  return response({files:[f('used',null,data('existing'),DRIVE_LIMIT)]});
 }});
 await assert.rejects(large.append(source,'used'),err=>err.code==='cap');
 assert.equal(writes,1);
 const expired=driveClient({...session,expires:0},{fetcher:async()=>{writes++;}});
 await assert.rejects(expired.list(),err=>err.code==='expired');
 assert.equal(writes,1);
});

test('live integration stays off when no client is provisioned; guest copy still has an honest status',()=>{
 const panel=makeDrivePanel({getSnapshot:()=>({state:initial()}),clientId:''});
 assert.equal(panel.enabled,false);
 const html=panel.html();
 assert.match(html,/Guardado en este navegador/);
 assert.match(html,/La conexión aún no está activada/);
 assert.match(html,/5 MB/);
 assert.doesNotMatch(html,/data-drive="begin"/);
});

test('pilot button is enabled with a valid web client ID; initialization is idle',()=>{
 const panel=makeDrivePanel({getSnapshot:()=>({state:initial()}),clientId:'example.apps.googleusercontent.com',loadAuth:()=>assert.fail('never load Google until user asks')});
 assert.equal(panel.enabled,true);
 assert.match(panel.html(),/data-drive="begin"/);
 assert.doesNotMatch(panel.html(),/aún no está activada/);
});

function accountHarness({accounts,profiles=[],firstState=initial()}){
 let dlg,selected=0,state=firstState;
 const writes=[];
 const view={'#hx-account':{dataset:{},focus(){}},'#hx-account-label':{},'#hx-account-logout':{},'#hx-account-status':{}};
 const attrs=new Map();
 view['#hx-account-initials']={};
 view['#hx-account-photo']={parentElement:{dataset:{}},getAttribute:k=>attrs.get(k),setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k)};
 const doc={
  querySelector(q){return q==='#hx-drive-dialog'?dlg:q==='#hx-drive-dialog[open]'&&dlg?.open?dlg:view[q]??null;},
  createElement(){return {open:false,setAttribute(){},querySelector(){return {};},
   close(){this.open=false;},showModal(){this.open=true;},remove(){if(dlg===this)dlg=null;}};},
  body:{append(el){dlg=el;}}
 };
 const panel=makeDrivePanel({document:doc,getSnapshot:()=>({state}),
  clientId:'example.apps.googleusercontent.com',loadAuth:async()=>({}),
  authorize:async()=>({token:selected,expires:Date.now()+60_000}),
  client:({token})=>({list:async()=>accounts[token],profile:async()=>typeof profiles[token]==='function'?profiles[token]():profiles[token],
   read:async file=>file,
   append:async(value,parent)=>{
    const file=f('account'+token+'-copy'+writes.length,parent,value);
    accounts[token].push(file);writes.push({account:token,data:value});return file;
   },remove:async()=>{}})});
 return {panel,writes,view,choose:i=>{selected=i;},getDialog:()=>dlg,setState:s=>{state=s;}};
}

test('activating from an empty notebook is explicit, then edits save automatically; switching never copies to the other account',async()=>{
 const accounts=[[],[f('different',null,data('other account'))]];
 const {panel,writes,choose,setState}=accountHarness({accounts});
 try{
  assert.equal(panel.accountStatus().mode,'local');
  await panel.action('begin');await panel.action('authorize');
  assert.match(panel.html(),/Activar guardado automático/);
  assert.equal(writes.length,0);
  await panel.action('first');await panel.action('first-confirm');
  assert.equal(writes.length,1);assert.equal(panel.accountStatus().mode,'synced');
  setState({...initial(),...data('nuevo proyecto')});panel.schedule();
  assert.equal(panel.accountStatus().mode,'pending');
  await new Promise(resolve=>setTimeout(resolve,1750));
  assert.equal(writes.length,2);
  assert.equal(writes[1].data.projects[0].name,'nuevo proyecto');
  assert.equal(panel.accountStatus().mode,'synced');
  choose(1);await panel.action('switch');await panel.action('authorize');
  assert.equal(panel.accountStatus().mode,'review');
  assert.match(panel.html(),/no se han mezclado ni sobrescrito/i);
  assert.equal(writes.length,2);
 }finally{await panel.action('disconnect');}
 assert.equal(panel.accountStatus().mode,'local');
});

test('first activation checks Drive again instead of appending to a newly discovered copy',async()=>{
 const accounts=[[]],{panel,writes}=accountHarness({accounts,firstState:{...initial(),...data('local')}});
 try{
  await panel.action('begin');await panel.action('authorize');await panel.action('first');
  accounts[0].push(f('other-device',null,data('remote')));
  await panel.action('first-confirm');
  assert.equal(writes.length,0);
  assert.match(panel.html(),/Ya hay una copia en Drive/);
 }finally{await panel.action('disconnect');}
});

test('sidebar logout is visible only while connected and checks pending changes before leaving',async()=>{
 const accounts=[[f('existing',null,data('in sync'))]];
 const {panel,writes,view,setState,getDialog}=accountHarness({accounts,firstState:{...initial(),...data('in sync')}});
 try{
  panel.paintAccount();
  assert.equal(view['#hx-account-logout'].hidden,true);
  await panel.action('begin');await panel.action('authorize');
  assert.equal(view['#hx-account-logout'].hidden,false);
  assert.equal(view['#hx-account-label'].textContent,'Cuenta de Google');
  setState({...initial(),...data('not uploaded')});panel.schedule();
  await panel.action('request-logout');
  assert.match(getDialog().innerHTML,/cambios pendientes de sincronizar/);
  assert.equal(view['#hx-account-logout'].hidden,false);
  await panel.action('close');
  assert.equal(panel.accountStatus().mode,'pending');
  await panel.action('request-logout');await panel.action('disconnect');
  assert.equal(view['#hx-account-logout'].hidden,true);
  assert.equal(panel.accountStatus().mode,'local');
  assert.equal(writes.length,0);
  assert.equal(accounts[0][0].data.projects[0].name,'in sync');
 }finally{await panel.action('disconnect');}
});

test('sidebar logout closes a synced session immediately without deleting its copy',async()=>{
 const accounts=[[f('existing',null,data('in sync'))]];
 const {panel,view,getDialog}=accountHarness({accounts,firstState:{...initial(),...data('in sync')}});
 try{
  await panel.action('begin');await panel.action('authorize');
  assert.equal(panel.accountStatus().mode,'synced');
  await panel.action('request-logout');
  assert.equal(view['#hx-account-logout'].hidden,true);
  assert.equal(getDialog(),null);
  assert.equal(accounts[0].length,1);
 }finally{await panel.action('disconnect');}
});

test('Drive account profile uses existing permission and explicitly requests only avatar fields',async()=>{
 const api=driveClient(session,{fetcher:async(url,request)=>{
  assert.equal(new URL(url).pathname,'/drive/v3/about');
  assert.equal(new URL(url).searchParams.get('fields'),'user(emailAddress,displayName,photoLink)');
  assert.equal(request.headers.Authorization,'Bearer '+session.token);
  assert.equal(request.cache,'no-store');
  return response({user:{displayName:'Bruno Hornos',emailAddress:'bruno@example.test',
   photoLink:'https://lh3.googleusercontent.com/fixture',permissionId:'do not use'}});
 }});
 assert.deepEqual(await api.profile(),{email:'bruno@example.test',initials:'BH',photo:'https://lh3.googleusercontent.com/fixture'});
 assert.deepEqual(driveAvatar({displayName:'Élia Soto',photoLink:'https://googleusercontent.com.example.test/avatar'}),{email:'',initials:'ÉS',photo:''});
 assert.equal(driveAvatar({photoLink:'https://test:secret@lh3.googleusercontent.com/avatar'}).photo,'');
});

test('avatar uses initials if the photo fails and removes profile details on logout',async()=>{
 const {panel,view}=accountHarness({accounts:[[]],profiles:[{email:'bruno@example.test',initials:'BH',photo:'https://lh3.googleusercontent.com/fixture'}]});
 try{
  await panel.action('begin');await panel.action('authorize');
  const img=view['#hx-account-photo'];
  assert.equal(view['#hx-account-label'].textContent,'bruno@example.test');
  assert.equal(view['#hx-account-initials'].textContent,'BH');
  assert.equal(img.parentElement.dataset.avatar,'initials');
  img.onload();
  assert.equal(img.parentElement.dataset.avatar,'photo');
  img.onerror();
  assert.equal(img.parentElement.dataset.avatar,'initials');
  await panel.action('disconnect');
  assert.equal(img.getAttribute('src'),undefined);
  assert.equal(view['#hx-account-initials'].textContent,'');
  assert.equal(view['#hx-account-label'].textContent,'Iniciar sesión con Google');
 }finally{await panel.action('disconnect');}
});

test('a late profile cannot reappear after logout or override a different account',async()=>{
 let resolve;
 const delayed=new Promise(r=>{resolve=r;});
 const {panel,view,choose}=accountHarness({accounts:[[],[]],profiles:[()=>delayed,{email:'other@example.test',initials:'OT',photo:''}]});
 try{
  await panel.action('begin');await panel.action('authorize');
  choose(1);await panel.action('switch');await panel.action('authorize');
  resolve({email:'old@example.test',initials:'OL',photo:''});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(view['#hx-account-label'].textContent,'other@example.test');
  assert.equal(view['#hx-account-initials'].textContent,'OT');
 }finally{await panel.action('disconnect');}
});
