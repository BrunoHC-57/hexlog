import test from 'node:test';
import assert from 'node:assert/strict';
import {workspaceStore,accountWorkspaceKey} from '../account-workspace.mjs';
import {webcrypto} from 'node:crypto';
import {initial,makeStateStore,STATE_STORAGE_KEY} from '../state.mjs';
const project=(n)=>({id:'trial-'+n,name:'Ficha '+n,war:'143',faction:'colonial',items:{},target:{salvage:100},materials:{},tasks:[],done:false});
const fixture=(count)=>({...initial(),projects:Array.from({length:count},(_,n)=>project(n))});
const json=JSON.stringify;
let serial=0;
const blankDrive=()=>({projects:[],depotPiles:[],depots:[],diary:[],queue:[]});
async function setup(input,{account,hash='#settings',language}={}){
 const disk=new Map([[STATE_STORAGE_KEY,typeof input==='string'?input:json(input)]]);
 if(language)disk.set('hexlog.language.v1',language);
 const storage={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v)};
 Object.defineProperty(globalThis,"crypto",{value:webcrypto,configurable:true});
 const qaScope=await accountWorkspaceKey("fixture-permission-id",webcrypto);
 const scoped=workspaceStore(qaScope,storage,null);
 if(account)disk.set(scoped.key,json(account));
 const events={},nodes={};
 let viewOnly=false;
 const liveFetch=globalThis.fetch;
 const el=tag=>({tag,innerHTML:'',value:'',dataset:{},querySelectorAll:()=>[],setAttribute(){},addEventListener(){},showModal(){nodes.dialog=this;this.open=true;},close(){this.open=false;},remove(){if(tag==='dialog')delete nodes.dialog;},
  querySelector(q){if(q==='[data-temporary-drive]')return {checked:viewOnly};return (this.elements??={})[q]??={before(){},remove(){}}},click(){nodes.download={name:this.download,url:this.href}}});
 Object.defineProperty(globalThis,'navigator',{value:{},configurable:true});
 globalThis.document={querySelector:q=>q.startsWith('dialog')||q.startsWith('#hx-drive-dialog')?nodes.dialog:(nodes[q]??=el(q)),addEventListener:(k,fn)=>{if(k==='click'&&events.click)events.driveClick=events.click;events[k]=fn;},createElement:tag=>el(tag),body:{append(){}},documentElement:{dataset:{}}};
 globalThis.window={addEventListener(){}};
 globalThis.location={hash,protocol:'file:'};
 globalThis.localStorage=storage;
 globalThis.FormData=class {constructor(form){this.entries=form.entries||{}}get(k){return this.entries[k]??null;}};
 const blobs=new Map();
 URL.createObjectURL=blob=>{const url='blob:trial-'+(blobs.size+1);blobs.set(url,blob);return url;};
 URL.revokeObjectURL=()=>{};
 await import('../app.mjs?backup-trial='+ ++serial);
 const store=makeStateStore({storage,locks:null});
 const change=(target)=>events.change({target});
 const submit=(form,entries,dialog)=>events.submit({preventDefault(){},target:{dataset:{form},entries,closest:()=>dialog??nodes.dialog}});
 const click=(action,k='')=>events.click({target:{closest:()=>({dataset:{action,k}})}});
 const drive=async action=>{
  events.driveClick({target:{closest:()=>({dataset:{drive:action}})}});
  await new Promise(resolve=>setImmediate(resolve));
 };
 const connect=async({temporary=false,cloud=[]}={})=>{
  viewOnly=temporary;
  globalThis.google={accounts:{oauth2:{initTokenClient:({callback})=>({requestAccessToken:()=>callback({scope:'https://www.googleapis.com/auth/drive.appdata',access_token:'test',expires_in:60})})}}};
  globalThis.fetch=async url=>{
   const u=String(url);
   const payload=u.includes('/about?')?{user:{permissionId:'fixture-permission-id'}}:u.includes('alt=media')?{version:1,data:cloud.find(x=>u.includes('/'+x.id+'?'))?.data}:{files:cloud};
   return Response.json(payload);
  };
  await drive('begin');await drive('authorize');
  for(let i=0;i<30&&nodes['#hx-account']?.dataset.mode==='review'&&!nodes.dialog;i++)await new Promise(resolve=>setImmediate(resolve));
  await new Promise(resolve=>setTimeout(resolve,30));
 };
 const disconnect=async()=>{
  await drive('disconnect');globalThis.fetch=liveFetch;delete globalThis.google;
 };
 const fakeGoal=()=>Object.assign(el('fake'),{projectContext:store.read().state});
 return {
  store, scoped, disk, change, submit, click, connect, disconnect, drive,
  main:()=>nodes['main'].innerHTML,nav:()=>nodes.nav.innerHTML,
  createGoal:(title,dialog=fakeGoal())=>submit('goal',{title,material:'salvage',amount:'1000'},dialog),
  fakeGoal,
  importCopy:(body)=>change({id:'import',dataset:{},files:[{size:Buffer.byteLength(body),text:async()=>body}]}),
  error:(dlg=nodes.dialog)=>dlg.querySelector('[data-creation-error]').textContent,
  dialog:()=>nodes.dialog,
  restore:()=>submit('import'),
  downloaded:async()=>nodes.download?{name:nodes.download.name,text:await blobs.get(nodes.download.url).text()}:null,
 };
}

test('el indicador de proyectos solo muestra plazas extra al invitado',async()=>{
 const qa=await setup(fixture(2),{account:fixture(4),hash:'#projects'});
 assert.match(qa.main(),/2 activos · Límite: 3 · \+7 si inicias sesión/);
 try{
  await qa.connect();
  assert.match(qa.main(),/4 activos · Límite: 10<\/small>/);
  assert.doesNotMatch(qa.main(),/\+7 si inicias sesión/);
 }finally{await qa.disconnect();}
 assert.match(qa.main(),/2 activos · Límite: 3 · \+7 si inicias sesión/);
});

test('entran por enlace directo y el invitado solo ve la llamada a iniciar sesión',async()=>{
 for(const [hash,feature] of [['#stock','Depósitos'],['#diary','el Diario de guerra']]){
  const qa=await setup(fixture(1),{hash});
  assert.equal(qa.main(),'<section class="account-gate" aria-labelledby="account-gate-title"><h1 id="account-gate-title">Inicia sesión para desbloquear '+feature+'</h1><button type="button" class="primary" data-action="account-gate" >Iniciar sesión con Google</button></section>');
 }
});

test('el invitado puede crear el tercero, pero no el cuarto; los terminados no cuentan',async()=>{
 const input=fixture(8);
 input.projects.slice(2).forEach(p=>p.done=true);
 const qa=await setup(input);
 await qa.createGoal('Tercero activo');
 assert.equal(qa.store.read().state.projects.length,9);
 assert.equal(qa.store.read().state.projects.filter(p=>!p.done).length,3);
 const before=qa.store.raw(),d=qa.fakeGoal();
 await qa.createGoal('Cuarto',d);
 assert.equal(qa.store.raw(),before);
 assert.match(qa.error(d),/Límite: 3 \(\+7 si inicias sesión con Google\)/);
 await qa.click('new-goal');
 assert.match(qa.dialog().innerHTML,/Límite de proyectos activos/);
 assert.match(qa.dialog().innerHTML,/Iniciar sesión con Google/);
});

test('dos formularios simultáneos de invitado no superan los tres activos', async()=>{
 const qa=await setup(fixture(2)),left=qa.fakeGoal(),right=qa.fakeGoal();
 await Promise.all([qa.createGoal('Primero',left),qa.createGoal('Segundo',right)]);
 assert.equal(qa.store.read().state.projects.length,3);
 assert.match(qa.error(right),/Límite: 3 \(\+7 si inicias sesión con Google\)/);
});

test('Google permite diez activos y cerrar sesión no cambia ni bloquea fichas existentes',async()=>{
 const qa=await setup(fixture(9),{account:fixture(9)});
 try{
  await qa.connect();
  await qa.createGoal('Décimo');
  assert.equal(qa.scoped.read().state.projects.length,10);
  assert.equal(qa.store.read().state.projects.length,9);
  const d=qa.fakeGoal();
  await qa.createGoal('Undécimo',d);
  assert.match(qa.error(d),/Límite: 10\./);
 }finally{await qa.disconnect();}
 assert.equal(qa.store.read().state.projects.length,9);
 await qa.click('select-project','trial-0');
 await qa.submit('task',{text:'Todavía puedo editar'});
 assert.equal(qa.store.read().state.projects[0].tasks[0].text,'Todavía puedo editar');
 const d=qa.fakeGoal();
 await qa.createGoal('Invitado otra vez',d);
 assert.match(qa.error(d),/Límite: 3 \(\+7 si inicias sesión con Google\)/);
});

test('terminar un objetivo de farmeo conserva su ficha y libera un hueco sin afectar al diario',async()=>{
 const qa=await setup(fixture(3));
 await qa.click('select-project','trial-0');
 await qa.click('finish-farm');
 await qa.submit('finish-farm');
 assert.equal(qa.store.read().state.projects[0].done,true);
 assert.equal(qa.store.read().state.projects.length,3);
 assert.equal(qa.store.read().state.diary.length,0);
 await qa.createGoal('Nuevo activo');
 assert.equal(qa.store.read().state.projects.length,4);
 assert.equal(qa.store.read().state.projects.filter(p=>!p.done).length,3);
});

test('se conservan las 501 fichas antiguas y se exportan como copia normal, sin truncar',async()=>{
 const qa=await setup(fixture(501));
 await qa.click('export');
 const file=await qa.downloaded();
 assert.match(file.name,/^hexlog-guerra-143\.json$/);
 assert.equal(JSON.parse(file.text).projects.length,501);
 const d=qa.fakeGoal();
 await qa.createGoal('No se admite sin hacer sitio',d);
 assert.equal(qa.store.read().state.projects.length,501);
 assert.match(qa.error(d),/Ya tienes 501/);
});

test('un original ilegible no se exporta como copia vacía; la recuperación descarga los bytes intactos',async()=>{
 const raw='{"version":1,"projects":[{"name":"Datos QA todavía aquí"}';
 const qa=await setup(raw);
 await qa.click('export');
 assert.equal(await qa.downloaded(),null);
 assert.match(qa.dialog().innerHTML,/Descargar archivo de recuperación/);
 await qa.submit('recovery');
 assert.deepEqual(await qa.downloaded(),{name:'hexlog-recuperacion.txt',text:raw});
 assert.equal(qa.store.raw(),raw);
});

test('la copia normal lee la última versión de otra pestaña y no incluye su almacenamiento de códigos',async()=>{
 const qa=await setup(fixture(0));
 qa.disk.set('hexlog.depot.codes.v1',json([['sintetico','NO-EXPORTAR']]));
 await qa.store.transact(n=>n.projects.push(project('nuevo')));
 await qa.click('export');
 const {text}=await qa.downloaded();
 assert.equal(JSON.parse(text).projects.length,1);
 assert.doesNotMatch(text,/NO-EXPORTAR|_hexlogLocalRevision/);
});

test('importar rechaza un cambio posterior al diálogo y una nueva confirmación permite restaurar',async()=>{
 const qa=await setup(fixture(1));
 await qa.importCopy(json(fixture(0)));
 await qa.store.transact(n=>n.projects.push(project('otra-pestaña')));
 const recent=qa.store.raw();
 await qa.restore();
 assert.equal(qa.store.raw(),recent);
 assert.equal(qa.store.read().state.projects.length,2);
 assert.match(qa.error(),/Otra pestaña guardó cambios/);
 await qa.importCopy(json(fixture(0)));
 await qa.restore();
 assert.deepEqual(qa.store.read().state.projects,[]);
});

test('se puede restaurar sobre datos ilegibles si no han cambiado; no se tocan los códigos',async()=>{
 const qa=await setup('{dañado');
 qa.disk.set('hexlog.depot.codes.v1','[[\"prueba\",\"ficticio\"]]');
 await qa.importCopy(json(fixture(13)));
 await qa.restore();
 assert.equal(qa.store.read().state.projects.length,13);
 assert.equal(qa.disk.get('hexlog.depot.codes.v1'),'[["prueba","ficticio"]]');
});

test('una copia inválida no abre confirmación ni sustituye los datos',async()=>{
 const qa=await setup(fixture(1));
 const before=qa.store.raw();
 await qa.importCopy('{copia mala');
 assert.equal(qa.dialog(),undefined);
 assert.equal(qa.store.raw(),before);
});

test('Ajustes distingue guardar en Drive de exportar un JSON',async()=>{
 const qa=await setup(fixture(1));
 assert.match(qa.main(),/copia JSON incluye proyectos y datos de la libreta.*No incluye los cálculos, las capas del mapa, los depósitos, sus códigos privados ni el Diario de guerra/);
 assert.match(qa.main(),/Inicia sesión para guardar tu progreso automáticamente/);
 await qa.importCopy(json(fixture(2)));
 assert.match(qa.dialog().innerHTML,/Los cambios solo se guardarán en este navegador/);
 assert.match(qa.dialog().innerHTML,/Los depósitos y el Diario de guerra no cambiarán/);
});

test('la importación en una cuenta avisa de que se pausará Drive',async()=>{
 const qa=await setup(fixture(1),{account:fixture(2)});
 try{
  await qa.connect();
  await qa.importCopy(json(fixture(3)));
  assert.match(qa.dialog().innerHTML,/La sincronización con Google Drive se pausará/);
  assert.match(qa.dialog().innerHTML,/Los depósitos y el Diario de guerra no cambiarán/);
 }finally{await qa.disconnect();}
});


test('el selector cambia los textos pero no los datos de la libreta',async()=>{
 const state=fixture(2);
 state.projects[1].name='Mis recursos';
 const qa=await setup(state,{hash:'#projects'});
 const before=qa.store.raw();
 assert.match(qa.main(),/Nuevo objetivo de farmeo/);
 await qa.click('set-language','en');
 assert.equal(document.documentElement.lang,'en');
 assert.match(qa.main(),/New gathering goal/);
 assert.match(qa.main(),/Salvage/);
 assert.match(qa.main(),/Mis recursos/);
 assert.match(qa.nav(),/>War diary<\/a>/);
 assert.equal(qa.disk.get('hexlog.language.v1'),'en');
 assert.equal(qa.store.raw(),before);
 await qa.click('set-language','es');
 assert.match(qa.main(),/Nuevo objetivo de farmeo/);
 assert.equal(qa.store.raw(),before);
});

test('la preferencia se restaura al cargar y también traduce la pantalla bloqueada',async()=>{
 const qa=await setup(fixture(1),{hash:'#diary',language:'en'});
 assert.equal(document.documentElement.lang,'en');
 assert.match(qa.main(),/Sign in to unlock the war diary/);
 assert.match(qa.main(),/Sign in with Google/);
});

test('Ajustes, copias y el diálogo de Google siguen el idioma sin cambiar la libreta',async()=>{
 const qa=await setup(fixture(1),{hash:'#settings',language:'en'});
 const original=qa.store.raw();
 assert.match(qa.main(),/Active war/);
 assert.doesNotMatch(qa.main(),/Research and access|data-change="knownTech"|data-change="sites"/);
 assert.match(qa.main(),/Google account/);
 assert.match(qa.main(),/Catalogue/);
 assert.doesNotMatch(qa.main(),/English preview|Copia de seguridad/);
 await qa.importCopy(json(fixture(2)));
 assert.match(qa.dialog().innerHTML,/Import backup/);
 assert.match(qa.dialog().innerHTML,/the guest notebook/);
 await qa.click('close-dialog');
 globalThis.google={accounts:{oauth2:{}}};
 try{await qa.click('account-gate');}finally{delete globalThis.google;}
 assert.equal(qa.dialog().lang,'en');
 assert.match(qa.dialog().innerHTML,/Read-only mode/);
 await qa.click('close-dialog');
 await qa.click('set-language','es');
 assert.match(qa.main(),/Copia de seguridad/);
 assert.equal(qa.store.raw(),original);
});

test('la consulta rival vive solo en Calculadora y no altera la facción activa',async()=>{
 const qa=await setup(fixture(1),{hash:'#calc',language:'en'});
 const original=qa.store.raw();
 assert.match(qa.main(),/Browse catalogue: Warden/);
 await qa.click('calc-browse');
 assert.match(qa.main(),/other faction/);
 assert.equal(qa.store.raw(),original);
 assert.equal(document.documentElement.dataset.faction,'colonial');
 await qa.click('calc-browse');
 assert.match(qa.main(),/Browse catalogue: Warden/);
 const project=await setup(fixture(1),{hash:'#projects',language:'en'});
 assert.doesNotMatch(project.main(),/data-action="calc-browse"/);
});

test('read-only Depot and Diary gates reopen the temporary preview without exposing cloud data on the page',async()=>{
 for(const [hash,language] of [['#stock','es'],['#diary','en']]){
  const qa=await setup(fixture(1),{hash,language});
  const original=qa.store.raw();
  const data={...blankDrive(),projects:[{...project(19),name:'FICHA TEMPORAL'}]};
  try{
   await qa.connect({temporary:true,cloud:[{id:'cloud-fixture',data}]});
   assert.match(qa.dialog().innerHTML,/FICHA TEMPORAL/);
   await qa.drive('close');
   const html=qa.main();
   assert.match(html,language==='es'?/Estás en modo solo lectura/:/You’re in read-only mode/);
   assert.match(html,/data-drive="preview"/);
   assert.doesNotMatch(html,/FICHA TEMPORAL|data-action="account-gate"/);
   await qa.drive('preview');
   assert.match(qa.dialog().innerHTML,/FICHA TEMPORAL/);
   assert.equal(qa.store.raw(),original);
  }finally{await qa.disconnect();}
  assert.match(qa.main(),/data-action="account-gate"/);
  assert.equal(qa.store.raw(),original);
 }
});

test('private notices open from direct routes and change language without changing local data',async()=>{
 const qa=await setup(fixture(1),{hash:'#privacy'});
 const old=qa.store.raw();
 assert.match(qa.main(),/<h1>Privacidad<\/h1>/);
 await qa.click('set-language','en');
 assert.match(qa.main(),/<h1>Privacy<\/h1>/);
 assert.equal(qa.store.raw(),old);
 const credits=await setup(fixture(1),{hash:'#credits',language:'en'});
 assert.match(credits.main(),/<h1>Credits<\/h1>/);
 assert.match(credits.main(),/CC BY-NC 4\.0/);
});

test('obsolete research settings are absent in ES and EN but old notebook data remains intact',async()=>{
 const input={...fixture(1),knownTech:{tier2:true},sites:{garage:true}};
 for(const language of ['es','en']){
  const qa=await setup(input,{hash:'#settings',language});
  assert.doesNotMatch(qa.main(),/Investigación y acceso|Research and access|data-change="knownTech"|data-change="sites"/);
  assert.match(qa.main(),language==='es'?/Guerra activa/:/Active war/);
  assert.match(qa.main(),language==='es'?/Copia de seguridad/:/Backup/);
  assert.deepEqual(qa.store.read().state.knownTech,{tier2:true});
  assert.deepEqual(qa.store.read().state.sites,{garage:true});
 }
});

test('Settings places all four cards directly in the responsive grid and retains the Drive panel anchor',async()=>{
 const qa=await setup(fixture(1),{hash:'#settings'});
 const html=qa.main();
 assert.equal((html.match(/class="settings-grid"/g)||[]).length,1);
 assert.doesNotMatch(html,/<div class="(?:layout|stack)">/);
 assert.match(html,/class="settings-grid"><section class="panel"><h2>Guerra activa/);
 assert.match(html,/<\/section><section class="panel"><h2>Copia de seguridad/);
 assert.match(html,/<\/section><div id="hx-drive-panel" tabindex="-1">/);
 assert.match(html,/<\/div><section class="panel"><h2>Catálogo/);
});

test('automatic war is selected by default; changing to manual retains dated projects and records',async()=>{
 const qa=await setup(fixture(1),{hash:'#settings'});
 assert.match(qa.main(),/data-change="follow-war" checked/);
 assert.doesNotMatch(qa.main(),/data-form="war"/);
 await qa.change({dataset:{change:'follow-war'},checked:false});
 assert.match(qa.main(),/data-form="war"/);
 assert.equal(qa.disk.get('hexlog.war-follow.v1'),'manual');
 await qa.submit('war',{war:'144'});
 assert.equal(qa.store.read().state.war,'144');
 assert.equal(qa.store.read().state.projects[0].war,'143');
 await qa.change({dataset:{change:'follow-war'},checked:true});
 assert.match(qa.main(),/data-change="follow-war" checked/);
 assert.doesNotMatch(qa.main(),/data-form="war"/);
 assert.equal(qa.store.read().state.projects[0].war,'143');
});
