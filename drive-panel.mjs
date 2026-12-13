import {ui,uiLanguage,formatUI} from './i18n.mjs?v=0.1.83';
import {initial} from './state.mjs';
import {GOOGLE_DRIVE_CLIENT_ID} from './drive-config.mjs?v=0.1.63';
import {projectForDrive,driveHasData,driveFingerprint,driveSummary,driveReady,driveStatus,driveHeads,driveArchives,driveOldCopies,driveClient,loadGoogleDrive,authorizeDrive,applyDriveData,DRIVE_LIMIT} from './drive-sync.mjs?v=0.1.95';

import {planRecovery,recover} from './drive-recovery.mjs?v=0.1.95';

const tr=(es,en)=>uiLanguage()==='en'?en:es;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const size=n=>formatUI(n>=1e6?n/1e6:n>=1e3?n/1e3:n)+' '+(n>=1e6?'MB':n>=1e3?'KB':'B');
const button=(text,action,style='subtle')=>'<button type="button" class="'+style+'" data-drive="'+action+'">'+esc(text)+'</button>';
const note='Se guardan proyectos y su progreso, depósitos y su contenido, y diario de guerra. La copia no incluye códigos privados de depósitos, los cálculos, las chinchetas, los ajustes del mapa, las contraseñas ni los datos del perfil. No pongas datos personales ni códigos en nombres y notas que quieras sincronizar.';

export function makeDrivePanel({getSnapshot,saveCloud,download,enterWorkspace,enterCachedWorkspace,leaveWorkspace,guestSnapshot,guestLegacyCounts,offerGuestTransfer,copySelected,copyLegacy,tabSession,mayPull=()=>true,digest,readClean=()=>null,writeClean=()=>{},readHead=()=>null,rememberHead=()=>{},readPause=()=>null,releasePause=async()=>true,onConnectError=()=>{},onConnectionChange=()=>{},document:doc=globalThis.document,clientId=GOOGLE_DRIVE_CLIENT_ID,loadAuth=loadGoogleDrive,authorize=authorizeDrive,client=driveClient}){
 let session,abort,api,oauth,base=null,entries=[],cloud=[],pending,auto=false,working=false,message='',timer,expiryTimer,expired=false,serial=0,avatar=null,lastConnected=false,workspaceOpened=false,temporary=false,firstArmed=false,cloudRead=false,verified=false,loadingRestore=false,blockedStore=false;
 const enabled=driveReady(clientId);
 const local=()=>projectForDrive(getSnapshot().state);
 const count=(n,singular,plural)=>formatUI(n)+' '+ui(n===1?singular:plural);
 const textSummary=data=>{const a=driveSummary(data);return count(a.projects,'proyecto','proyectos')+', '+count(a.depots,'depósito','depósitos')+', '+count(a.items,'entrada de depósito','entradas de depósitos')+(uiLanguage()==='en'?' and ':' y ')+count(a.diary,'registro del diario','registros del diario')+' · '+size(a.bytes);};
 const saved=(file,data)=>({id:file.id,fingerprint:driveFingerprint(data)});
 function status(){
  if(!session)return message||'Guardado en este navegador.';
  if(temporary)return message||'Vista temporal: no se guarda una copia en el navegador.';
  if(loadingRestore)return 'Recuperando tu sesión de Google. No hace falta pulsar de nuevo.';
  if(enterWorkspace&&!workspaceOpened)return 'Abriendo tu libreta de Google…';
  if(connected()&&!cloudRead)return message||'Comprobando Drive automáticamente…';
  if(message)return message;
  if(Date.now()>session.expires-5000)return 'La conexión caducó. Guardado en este navegador.';
  if(readPause())return 'Sincronización pausada por una importación local. Tus datos no se subirán hasta que la reanudes.';
  const current=driveStatus(local(),cloud,base);
  return ({synced:'Al día con Drive.',upload:'Guardado en este navegador; pendiente de sincronizar.',empty:'Drive conectado. Todavía no hay nada de HEXLOG para sincronizar.',
    'first-upload':firstArmed?'Primera copia pendiente de sincronizar.':'Hay progreso en este navegador y Drive aún no tiene una copia.',download:'Hay una copia de Drive para abrir en este navegador.',
    review:'Este navegador y Drive tienen datos diferentes. No se han mezclado ni sobrescrito.',
    conflict:'Hay varias versiones en Drive. Descárgalas para comparar los cambios. HEXLOG no ha sobrescrito ninguna.',
    'cloud-deleted':'Se ha borrado la copia de Drive. HEXLOG no la volverá a crear sin tu autorización.'})[current];
 }
 const connected=()=>Boolean(session&&!temporary&&(!enterWorkspace||workspaceOpened)&&Date.now()<session.expires-5000);
 function accountStatus(){
  if(!enabled)return {mode:'local',label:'Guardado local'};
  if(expired||(session&&Date.now()>=session.expires-5000))return {mode:'expired',label:'Sesión caducada · guardado local'};
  if(!session)return {mode:'local',label:'Modo invitado · guardado local'};
  if(temporary)return {mode:'temporary',label:'Solo lectura · sin guardar'};
  if(loadingRestore)return {mode:'review',label:'Recuperando sesión…'};
  if(workspaceOpened&&!verified)return {mode:'review',label:'Cuenta abierta · Drive pendiente'};
  if(enterWorkspace&&!workspaceOpened)return {mode:'review',label:'Abriendo tu libreta de Google…'};
  if(!cloudRead)return {mode:'review',label:'Comprobando Drive…'};
  const current=driveStatus(local(),cloud,base);
  if(readPause())return {mode:'review',label:'Importación local · sincronización pausada'};
  if(cloudRead&&!cloud.length&&current==='empty')return {mode:'review',label:'Cuenta abierta · sin copia en Drive'};
  if(current==='synced'&&auto)return {mode:'synced',label:'Cambios sincronizados'};
  if((current==='upload'&&auto)||(current==='first-upload'&&firstArmed))return {mode:'pending',label:'Guardado local · pendiente de sincronizar'};
  if(current==='conflict'||current==='review')return {mode:'review',label:'Hay versiones distintas · sin sobrescribir'};
  return {mode:'review',label:'Cuenta conectada · revisa el guardado'};
 }
 function paintAvatar(active){
  const current=active?avatar:null;
  const initials=doc.querySelector('#hx-account-initials'), image=doc.querySelector('#hx-account-photo');
  if(!initials||!image?.parentElement||!image.removeAttribute)return;
  const frame=image.parentElement, photo=current?.photo;
  initials.textContent=current?.initials??'';
  const fallback=()=>{
   image.hidden=true;initials.hidden=!current?.initials;
   frame.dataset.avatar=current?.initials?'initials':'generic';
  };
  if(!photo){
   image.onload=image.onerror=null;image.removeAttribute('src');fallback();return;
  }
  if(image.getAttribute('src')===photo)return;
  fallback();
  image.onload=()=>{
   if(avatar!==current||!session||Date.now()>=session.expires-5000)return;
   image.hidden=false;initials.hidden=true;frame.dataset.avatar='photo';
  };
  image.onerror=fallback;
  image.setAttribute('src',photo);
 }
 async function loadAvatar(connection,generation){
  try{
   const identity=await connection.profile?.();
   if(generation!==serial||!identity||!session)return;
   avatar=identity;paintAccount();
  }catch{/* Profile is cosmetic; missing metadata must not interrupt synchronization. */}
 }
 function paintAccount(){
  const status=accountStatus(),label=doc.querySelector('#hx-account-status'),control=doc.querySelector('#hx-account');
  const title=doc.querySelector('#hx-account-label'),logout=doc.querySelector('#hx-account-logout');
  const connected=!['local','expired'].includes(status.mode);
  const text=connected?(avatar?.email||ui('Cuenta de Google')):enabled?ui('Iniciar sesión con Google'):ui('Modo invitado');
  if(label&&label.textContent!==ui(status.label))label.textContent=ui(status.label);
  if(title&&title.textContent!==text)title.textContent=text;
  if(control){control.dataset.mode=status.mode;control.title=connected?(avatar?.email||ui('Cuenta de Google')):'';}
  paintAvatar(connected);
  if(logout){
   const restoreFocus=!connected&&doc.activeElement===logout;
   logout.hidden=!connected;
   if(restoreFocus)control?.focus();
  }
  if(connected!==lastConnected){lastConnected=connected;onConnectionChange();}
 }
 function html(){
  let options=enabled?button(expired?ui("Volver a iniciar sesión con Google"):ui("Iniciar sesión con Google"),'begin','primary'):("<button type=\"button\" disabled aria-describedby=\"hx-drive-unavailable\">"+ui("Conectar Google Drive")+"</button><small id=\"hx-drive-unavailable\" class=\"muted\">"+ui("La conexión aún no está activada. Puedes exportar e importar una copia manual.")+"</small>");
  if(temporary&&session){
   options=(cloud.length===1?button(ui("Ver copia en modo solo lectura"),'preview','primary'):'')+button(ui("Cerrar sesión"),'disconnect');
  }else if(connected()&&(!cloudRead||(!verified&&enterWorkspace))){
   options=button(ui("Comprobar Drive"),'check')+button(ui("Cerrar sesión"),'disconnect');
  }else if(connected()){
   const current=driveStatus(local(),cloud,base);
   options=button(ui("Comprobar Drive"),'check')+button(ui("Cambiar cuenta"),'switch')+button(ui("Cerrar sesión"),'disconnect');
   if(!firstArmed&&['first-upload','empty'].includes(current))options+=button(ui("Activar guardado automático"),'first','primary');
   if(['conflict','review'].includes(current))options+=button(tr('Comparar y recuperar','Compare and recover'),'compare','primary');
   options+=button(tr('Descargar libreta local','Download local notebook'),'export-local');
   if(current==='download')options+=button(ui("Abrir copia de Drive aquí"),'pull','primary');
   if(current==='upload'&&(!auto||readPause()))options+=button(ui("Subir mis cambios locales"),'review-upload','primary');
   if(current==='synced'&&readPause())options+=button(ui("Reanudar sincronización"),'resume','primary');
   if(guestSnapshot)options+=button(ui("Copiar datos de invitado"),'copy-guest');
   if(copyLegacy&&!guestLegacyCounts)options+=button(ui("Recuperar depósitos o diario de invitado"),'copy-legacy');
   if(cloud.length===1)options+=button(ui("Ver copia en modo solo lectura"),'preview');
   if(cloud.length)options+=button(ui("Borrar copia de Drive…"),'erase','danger');
   if(cloud.length>1)options+=cloud.map((_,i)=>button(ui('Descargar versión {n}',{n:i+1}),'export:'+i)).join('');
  }
  const summary=cloudRead&&session?
   (cloud.length===1?("<p class=\"muted\">"+ui("En Drive:")+" <strong>")+esc(textSummary(cloud[0].data))+'</strong>.</p>':
    !cloud.length?("<p class=\"muted\">"+ui("Esta cuenta todavía no tiene una copia en Drive. Los datos de invitado solo están en el dispositivo donde los apuntaste.")+"</p>"):''):'';
  let copySize=ui("No disponible");
  try{copySize=size(driveSummary(local()).bytes);}catch{/* Keep the recovery view available when local data is unreadable. */}
  return ("<section class=\"panel\" aria-labelledby=\"hx-drive-title\"><h2 id=\"hx-drive-title\">"+ui("Cuenta de Google")+"</h2><p class=\"muted\">"+ui("Opcional. Inicia sesión para guardar tu progreso automáticamente en la carpeta privada de HEXLOG de tu Google Drive.")+"</p><p data-drive-status role=\"status\">")+esc(ui(status()))+'</p>'+summary+("<p class=\"muted\">"+ui("Tamaño estimado de una copia de la libreta activa:")+" <strong>")+copySize+("</strong>"+ui(". Límite de HEXLOG para todas sus versiones en Drive: 5 MB.")+"</p><div class=\"actions\">")+options+'</div>'+
   (blockedStore?("<p class=\"warn\">"+ui("Este navegador no permite mantener la sesión al recargar. Si estás dentro de una vista integrada, abre HEXLOG directamente en una pestaña.")+"</p>"):'')+("<details><summary>"+ui("Qué se guarda y qué no")+"</summary><p>")+esc(ui(note))+("</p><p>"+ui("Solo se usa la carpeta de HEXLOG en tu Drive, no el resto de tus archivos. Durante tu sesión, se consulta tu correo y tu foto (o tu nombre para sacar las iniciales) para identificar la cuenta en el menú. HEXLOG usa una huella local de la cuenta para separar las libretas y no guarda el correo ni la foto. Al salir vuelves a la libreta de invitado. La libreta de Google queda en este navegador, separada. Si el equipo es compartido, elige «Modo solo lectura» antes de entrar.")+"</p></details></section>");
 }
 function paint(){
  const panel=doc.querySelector('#hx-drive-panel');
  if(panel)panel.innerHTML=html();
  paintAccount();
 }
 function close(){doc.querySelector('#hx-drive-dialog')?.close();doc.querySelector('#hx-drive-dialog')?.remove();}
 function show(title,description,action,label,{danger=false}={}){
  close();const d=doc.createElement('dialog');d.lang=uiLanguage();d.id='hx-drive-dialog';d.setAttribute('aria-label',title);
  d.innerHTML='<h2>'+esc(title)+'</h2>'+description+'<p data-drive-feedback class="warn" role="status" hidden></p>'+
   '<div class="actions">'+button(ui("Cancelar"),'close')+button(label,action,danger?'danger':'primary')+'</div>';
  doc.body.append(d);d.showModal();return d;
 }
 function feedback(err){
  if(err.code==='expired'){expire();return;}
  message=err.message||ui("No se completó la operación.");
  const dialogMsg=doc.querySelector('[data-drive-feedback]');
  if(dialogMsg){dialogMsg.hidden=false;dialogMsg.textContent=ui(message);}
  paint();
 }
 function clearSession(){
  serial++;tabSession?.clear();firstArmed=false;cloudRead=false;verified=false;loadingRestore=false;blockedStore=false;clearTimeout(timer);clearTimeout(expiryTimer);abort?.abort();session=null;api=null;base=null;auto=false;entries=[];cloud=[];pending=null;avatar=null;
  close();
  if(workspaceOpened){workspaceOpened=false;leaveWorkspace?.();}
  temporary=false;
 }
 function expire(){
  clearSession();expired=true;message=ui("Tu sesión de Google caducó. Los cambios siguen guardados en este navegador.");paint();
 }
 function disconnect(){
  clearSession();expired=false;message=ui("Sesión cerrada. Los datos de este navegador no se han borrado.");paint();
 }
 async function refresh(generation){
  const next=await api.list(),head=driveHeads(next);
  if(next.length&&!head.length)throw Error(ui("Las versiones de Drive no se pueden ordenar. No se ha modificado ningún dato."));
  if(head.length>5)throw Error(ui("Hay demasiadas versiones en conflicto. No se ha modificado ningún dato."));
  const copies=await Promise.all(head.map(file=>cloud.find(c=>c.id===file.id)??api.read(file)));
  if(generation!==serial)return false;
  entries=next;cloud=copies;cloudRead=true;
  return true;
 }
 async function push(generation,{first=false,allowPause=null}={}){
  const currentPause=readPause();
  if(currentPause&&currentPause!==allowPause)return;
  const value=local();
  const status=driveStatus(value,cloud,base);
  if(first ? !['first-upload','empty'].includes(status) : status!=='upload')return;
  // A stale client can only append; it never replaces another device's file.
  const file=await api.append(value,cloud[0]?.id??null);
  if(generation!==serial)return;
  base=saved(file,value);cloud=[{...file,data:value}];auto=true;
  if(!(await refresh(generation)))return;
  if(cloud.length!==1||cloud[0].id!==file.id){
   auto=false;message=ui("Drive cambió durante el guardado. Se conservan las versiones, sin sobrescribirlas.");return;
  }
  rememberClean(file.id,value);
  if(currentPause){await releasePause(currentPause);if(generation!==serial)return;if(readPause())auto=false;}
  message=ui('Copia de Drive guardada · {size}.',{size:size(driveSummary(value).bytes)});
  for(const old of driveOldCopies(entries,file)){
   if(generation!==serial)break;
   try{await api.remove(old);}catch{break;}
  }
 }
 function rememberClean(id,value){
  rememberHead(id);
  writeClean(id,driveFingerprint(value));
 }
 async function isClean(snapshot,remote){
  const value=projectForDrive(snapshot.state);
  const fingerprint=driveFingerprint(value);
  // A new device may already have local map/settings state. Only synced rows count.
  // A known baseline is required if the empty workbook might represent deletions.
  if(!driveHasData(value)&&!base&&!readHead()&&!readClean())return true;
  if(base&&base.id!==remote.id&&base.fingerprint===fingerprint)return true;
  const cached=readClean();
  if(digest&&cached?.id&&cached.id!==remote.id&&cached.hash===await digest(fingerprint))return true;
  // Migration from the earlier storage format: the previous head is usually retained.
  if(!cached&&readHead()&&readHead()!==remote.id){
   const old=entries.find(x=>x.id===readHead());
   if(old){try{const prior=await api.read(old);return fingerprint===driveFingerprint(prior.data);}catch{/* Preserve local if the older copy cannot be read. */}}
  }
  // A device still holding an exact, preserved branch may catch up without writing it back.
  // Local edits not present in the recovered cloud record remain subject to review.
  const retired=driveArchives(remote);
  if(retired.length){
   const preferred=readHead();
   const candidates=entries.filter(f=>retired.includes(f.id));
   candidates.sort((a,b)=>Number(b.id===preferred)-Number(a.id===preferred));
   for(const candidate of candidates.slice(0,5)){
    try{if(fingerprint===driveFingerprint((await api.read(candidate)).data))return true;}catch{/* Preserve local if any candidate is unreadable. */}
   }
  }
  return false;
 }
 async function reconcile(generation,{save=false,pull=true}={}){
  if(generation!==serial||!connected()||!cloudRead||(enterWorkspace&&!verified))return;
  let snapshot=getSnapshot(),value=projectForDrive(snapshot.state);
  const remote=cloud.length===1?cloud[0]:null;
  let state=driveStatus(value,cloud,base);
  if(remote&&state!=='synced'&&pull&&mayPull()&&!readPause()&&await isClean(snapshot,remote)){
   if(generation!==serial||!connected()||!mayPull()||readPause())return;
   if(await saveCloud(n=>{
    if(generation!==serial||!connected())throw Error(ui("La sesión ya no está activa."));
    return applyDriveData(n,remote.data);
   },snapshot.raw)&&generation===serial){snapshot=getSnapshot();value=projectForDrive(snapshot.state);state=driveStatus(value,cloud,base);}
  }
  if(generation!==serial||!connected())return;
  if(state==='synced'){base=saved(remote,value);rememberClean(base.id,value);firstArmed=false;auto=!readPause();message='';return;}
  if(!base&&remote&&readHead()===remote.id){
   base=saved(remote,remote.data);state=driveStatus(value,cloud,base);
   // Reconnecting to the exact last-synced revision is not a two-device conflict.
   // An explicit local-only import still takes priority across tabs.
   if(enterWorkspace&&tabSession&&!readPause())auto=true;
  }
  if(enterWorkspace&&tabSession&&!cloud.length&&!readHead()&&!base&&!readPause())firstArmed=true;
  if(state==='upload'&&save&&auto)await push(generation);
  if(state==='first-upload'&&save&&firstArmed)await push(generation,{first:true});
  if(['conflict','cloud-deleted','review'].includes(state)||(cloud.length===0&&readHead())){auto=false;firstArmed=false;}
 }
 async function check(generation,{save=false,pull=true}={}){
  if(await refresh(generation))await reconcile(generation,{save,pull});
 }
 function refreshVisible(){
  if(connected()&&!working&&mayPull()){
   if(enterWorkspace&&!verified)return run(g=>activate(session,g,{resumed:true}),true);
   if(!readPause())return run(g=>check(g,{save:true}),true);
  }
 }
 function schedule(){
  clearTimeout(timer);
  paintAccount();
  if(!connected()||(enterWorkspace&&!verified)||(!auto&&!firstArmed)||readPause())return;
  message='';
  timer=setTimeout(()=>run(async(generation)=>{await check(generation,{save:true});},true),1600);
 }
 async function run(work,silent=false){
  if(working){if(silent)schedule();return;}
  working=true;const generation=serial;
  if(!silent)message='';
  try{await work(generation);}catch(err){if(generation===serial){
   if(err.code==='conflict'){try{await refresh(generation);}catch{}}
   if(err.code!=='network')auto=false;
   feedback(err);
  }}finally{working=false;if(generation===serial)paint();}
 }
 async function activate(granted,generation,{viewOnly=false,resumed=false}={}){
  clearTimeout(expiryTimer);abort?.abort();session=granted;expired=false;verified=false;loadingRestore=resumed;
  abort=new AbortController();api=client(session,{signal:abort.signal});
  expiryTimer=setTimeout(()=>{if(generation===serial)expire();},Math.min(2147483647,Math.max(0,granted.expires-Date.now()-5000)));
  if(!enterWorkspace){verified=true;void loadAvatar(api,generation);await check(generation);return;}
  const valid=()=>generation===serial&&Boolean(session)&&Date.now()<session.expires-5000;
  try{
   if(resumed&&granted.workspace&&enterCachedWorkspace&&!workspaceOpened){
    workspaceOpened=true;
    try{enterCachedWorkspace(granted.workspace);}
    catch{workspaceOpened=false;}
   }
   if(resumed)paint();
   if(viewOnly){
    if(!(await refresh(generation))||!valid())return;
    temporary=true;void loadAvatar(api,generation);
    if(cloud.length===1)await action('preview');
    else message=cloud.length?ui("Hay varias versiones en Drive. Entra en modo normal para revisarlas."):ui("No hay una copia de HEXLOG para consultar.");
    return;
   }
   const identity=await api.account();
   if(!valid())return;
   avatar=identity.avatar;const alreadyOpened=workspaceOpened;workspaceOpened=true;
   let scope;
   try{scope=await enterWorkspace(identity.permissionId,valid,granted.workspace);}
   catch(error){workspaceOpened=alreadyOpened;throw error;}
   if(!scope||!valid())return;
   verified=true;
   if(typeof scope==='string')session={...granted,workspace:scope};
   blockedStore=tabSession?.write(session)===false;
   // Save the verified tab session first. A failed Drive list or damaged cloud copy must not discard it.
   if(!(await refresh(generation))||!valid())return;
   loadingRestore=false;message='';
   await reconcile(generation,{save:false,pull:true});
   if(!valid())return;
   if(firstArmed||(auto&&driveStatus(local(),cloud,base)==='upload'))schedule();
   if(blockedStore)onConnectError(ui("Tu navegador bloquea mantener esta sesión al recargar."));
   if(!resumed||offerGuestTransfer){
    let hasCandidates=false;
    try{
     const guest=guestSnapshot().state,active=getSnapshot().state,ids=new Set(active.projects.map(p=>p.id));
     const legacy=guestLegacyCounts?.(active,guest);
     hasCandidates=guest.projects.some(p=>!ids.has(p.id))||Boolean(legacy?.depots||legacy?.diary);
    }catch{/* Unreadable guest data never blocks the Google workspace. */}
    if(hasCandidates&&(!offerGuestTransfer||offerGuestTransfer(resumed)))await action('copy-guest');
   }
  }catch(error){
   if(generation!==serial)return;
   loadingRestore=false;
   if(error.code==='expired'){expire();return;}
   if(error.code==='identity'){clearSession();message=error.message;onConnectError(message);}
   else if(workspaceOpened&&(verified||Boolean(granted.workspace))){auto=false;firstArmed=false;message='Tu libreta sigue abierta. '+(error.message||ui("No se pudo comprobar Drive."));}
   else if(resumed&&error.code==='network'){session=null;clearTimeout(expiryTimer);message=ui("Sin conexión para recuperar la sesión. Se intentará de nuevo al volver la conexión.");}
   else{clearSession();message=error.message||ui("No se pudo abrir la libreta de Google.");onConnectError(message);}
   paint();
  }finally{if(generation===serial)loadingRestore=false;}
 }
 function restoreTab(){
  if(!enabled||session||working)return;
  const cached=tabSession?.read();
  if(cached)return run(g=>activate(cached,g,{resumed:true}));
  const status=tabSession?.status?.();
  if(status==='expired'){expired=true;message=ui("El permiso de Google ya había caducado al recargar.");paint();}
  if(status==='blocked'){blockedStore=true;paint();}
 }
 async function action(a){
  if(a==='request-logout'){
   if(!session)return;
   const changed=connected()&&driveFingerprint(local())!==(cloud.length===1?driveFingerprint(cloud[0].data):driveFingerprint(projectForDrive(initial())));
   if(changed||working){
    return show(ui("Cerrar sesión"),("<p>"+ui("Hay cambios pendientes de sincronizar. Si sales ahora, seguirán guardados en este navegador.")+"</p>"),'disconnect',ui("Cerrar sesión"),{danger:true});
   }
   disconnect();return;
  }
  if(a==='disconnect'){disconnect();return;}
  if(a==='close'){close();return;}
  if(a==='switch'){disconnect();a='begin';}
  if(a==='begin'){
   if(!enabled||session)return;
   let summary=ui("No se pudo leer la libreta de invitado.");
   try{summary=textSummary(local());}catch{/* Google opens a distinct workspace. */}
   const d=show(ui("Iniciar sesión con Google"),'<p>'+esc(ui(note))+'</p><p><strong>Libreta de invitado: '+esc(summary)+(".</strong> "+ui("HEXLOG usará como máximo 5 MB de tu Drive. Si no hay espacio, no se borrará ningún dato local.")+"</p><p>"+ui("Google te pedirá permiso para su carpeta de HEXLOG. Al conectar, se guardarán automáticamente los proyectos, depósitos y diario de esta cuenta, no los datos de invitado. La sesión se mantiene al recargar la misma pestaña hasta que caduque el permiso. Puedes elegir después si quieres copiar datos de invitado que estén en este navegador.")+"</p>")+(enterWorkspace?("<label class=\"check line hx-readonly-option\"><input type=\"checkbox\" data-temporary-drive><span><strong>"+ui("Modo solo lectura")+"</strong><small>"+ui("Consulta un resumen de la copia de Drive, sin editarlo ni descargar la libreta a este dispositivo.")+"</small></span></label>"):''),'authorize',ui("Continuar con Google"));
   const btn=d.querySelector('[data-drive="authorize"]');btn.disabled=true;btn.textContent=ui("Cargando Google…");
   try{oauth=await loadAuth();if(d.open){btn.disabled=false;btn.textContent=ui("Continuar con Google");}}catch(err){if(d.open)feedback(err);}
   return;
  }
  if(a==='authorize')return run(async(generation)=>{
   const dialog=doc.querySelector('#hx-drive-dialog[open]');
   if(!oauth||!dialog)return;
   const viewOnly=enterWorkspace&&Boolean(dialog.querySelector('[data-temporary-drive]')?.checked);
   const granted=await authorize(oauth,clientId);
   if(generation!==serial||dialog!==doc.querySelector('#hx-drive-dialog[open]'))return;
   close();await activate(granted,generation,{viewOnly});
  });
  if(!session)return;
  if(temporary&&!['preview','close','disconnect','request-logout'].includes(a))return;
  if(enterWorkspace&&!temporary&&!connected())return;
  if(enterWorkspace&&!verified&&!temporary){
   if(a==='check')return run(g=>activate(session,g,{resumed:true}));
   return;
  }
  if(a==='export-local'){
   const value=local();
   return download(JSON.stringify(applyDriveData(initial(),value),null,2),'hexlog-libreta-local.json');
  }
  if(a==='compare')return run(async g=>{
   if(!(await refresh(g))||!connected()||!['conflict','review'].includes(driveStatus(local(),cloud,base)))
    throw Error(tr('Drive ya no muestra un conflicto. Comprueba el estado antes de continuar.','Drive no longer reports a conflict. Check the current status first.'));
   const snapshot=getSnapshot();
   const source=[{label:tr('Este dispositivo','This device'),data:projectForDrive(snapshot.state)},...cloud.map((file,i)=>({label:tr('Drive: versión ','Drive: version ')+(i+1),data:file.data}))];
   const plan=planRecovery(source);
   pending={snapshot,plan,heads:cloud.map(f=>f.id).sort(),pause:readPause()};
   const summary='<ul>'+source.map(s=>'<li><strong>'+esc(s.label)+'</strong>: '+esc(textSummary(s.data))+'</li>').join('')+'</ul>';
   const types={projects:tr('Proyecto','Project'),depots:tr('Artículo de depósito','Depot item'),depotPiles:tr('Depósito','Depot'),diary:tr('Diario','Diary'),queue:tr('Producción pendiente','Queued production')};
   const rowName=(kind,row)=>kind==='depots'?row.item+' · '+row.stockpile:kind==='depotPiles'?row.stockpile+' · '+row.location:row.name??row.material??row.id;
   const preview=(kind,row)=>kind==='depots'||kind==='diary'?formatUI(row.quantity)+' '+(row.unit||''):row.done?tr('Terminado','Completed'):'';
   const differences=plan.conflicts.length?'<div class="hx-copy-projects">'+plan.conflicts.map(({kind,options},i)=>
    '<fieldset><legend>'+esc(types[kind]+': '+rowName(kind,options[0].row))+'</legend>'+options.map((opt,j)=>
     '<label class="check line"><input type="radio" name="hx-recovery-'+i+'" data-recover-index="'+i+'" value="'+j+'"><span>'+esc(opt.sources.map(k=>source[k].label).join(' · '))+' '+esc(preview(kind,opt.row))+'</span></label>'+
     '<details><summary>'+esc(tr('Ver datos de esta ficha','See this record'))+'</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(JSON.stringify(opt.row,null,2))+'</pre></details>').join('')+'</fieldset>').join('')+'</div>':
    '<p>'+esc(tr('No hay fichas con cambios incompatibles. Se conservará una sola copia de cada ficha idéntica.','No records have conflicting edits. Identical records will be kept once.'))+'</p>';
   const explanation=tr('Se creará una nueva versión con las fichas que existan en algún origen. Una ficha borrada en un dispositivo puede reaparecer si sigue en otra copia. Si una ficha cambió de forma diferente, elige qué versión conservar. Las copias anteriores de Drive no se borran.','A new version will keep records present in any source. A record deleted on one device may return if another copy still has it. Choose which version to keep for records with differing edits. Existing Drive copies are not deleted.');
   return show(tr('Comparar y recuperar','Compare and recover'),summary+'<p>'+esc(explanation)+'</p>'+differences+button(tr('Descargar libreta local','Download local notebook'),'export-local'),'recover-confirm',tr('Guardar versión recuperada','Save recovered version'));
  });
  if(a==='recover-confirm')return run(async g=>{
   const target=pending,d=doc.querySelector('#hx-drive-dialog[open]');
   if(!target?.plan||!d||!connected())return;
   const choices=[];
   for(const el of d.querySelectorAll('[data-recover-index]:checked'))choices[Number(el.dataset.recoverIndex)]=Number(el.value);
   if(target.plan.conflicts.some((_,i)=>!Number.isSafeInteger(choices[i])))
    throw Error(tr('Elige una versión para cada ficha marcada antes de guardar.','Choose a version for each conflicting record before saving.'));
   const value=recover(target.plan,choices);
   if(!(await refresh(g))||!connected()||target.snapshot.raw!==getSnapshot().raw||target.pause!==readPause()||
      JSON.stringify(target.heads)!==JSON.stringify(cloud.map(f=>f.id).sort()))
    throw Error(tr('Los datos cambiaron. Abre otra vez la comparación.','The data changed. Open the comparison again.'));
   auto=false;firstArmed=false;
   const file=await api.append(value,cloud[0].id,{recoverHeads:target.heads});
   if(g!==serial||!(await refresh(g)))return;
   if(cloud.length!==1||cloud[0].id!==file.id)
    throw Error(tr('Drive cambió durante la recuperación. Las copias se conservan; vuelve a compararlas.','Drive changed during recovery. The copies are preserved; compare them again.'));
   if(await saveCloud(n=>{
    if(g!==serial||!connected())throw Error(ui('La sesión ya no está activa.'));
    return applyDriveData(n,value);
   },target.snapshot.raw)&&g===serial){
    base=saved(file,value);rememberClean(file.id,value);
    if(target.pause)await releasePause(target.pause);
    if(g!==serial)return;
    auto=!readPause();message=tr('Versión recuperada y guardada en Drive. Las copias anteriores se conservan.','Recovered version saved in Drive. Earlier copies are preserved.');
    close();
   }
  });
  if(a==='check')return run(g=>check(g,{save:auto}));
  if(a==='review-upload'){
   pending={pause:readPause(),fingerprint:driveFingerprint(local())};
   return show(ui("Subir mis cambios locales"),("<p>"+ui("Se subirá una nueva versión de esta libreta y se reanudará la sincronización. Si Drive ha cambiado desde la última comprobación, no se sobrescribirá.")+"</p>"),'now',ui('Subir cambios y sincronizar'));
  }
  if(a==='now')return run(async g=>{
   const target=pending;
   if(!target||!(await refresh(g)))return;
   if(!connected()||target.pause!==readPause()||target.fingerprint!==driveFingerprint(local())||driveStatus(local(),cloud,base)!=='upload')
    throw Error(ui("La libreta cambió. Revisa los datos antes de subir."));
   await push(g,{allowPause:target.pause});if(g===serial)close();
  });
  if(a==='resume')return run(async g=>{
   const pause=readPause();
   if(!pause||!(await refresh(g)))return;
   if(pause!==readPause()||driveStatus(local(),cloud,base)!=='synced')throw Error(ui("La libreta cambió. Revisa la copia antes de reanudar."));
   await releasePause(pause);
   if(g===serial&&!readPause()){base=saved(cloud[0],local());rememberClean(base.id,local());auto=true;}
  });
  if(a==='copy-legacy'&&copyLegacy&&guestSnapshot){
   const guest=guestSnapshot();
   const deposits=guest.state.depotPiles.length+guest.state.depots.length,diary=guest.state.diary.length;
   if(!deposits&&!diary)return show(ui("Recuperar Depósitos y Diario"),("<p>"+ui("No hay datos antiguos de invitado para recuperar en este navegador.")+"</p>"),'close',ui("Cerrar"));
   pending={guestRaw:guest.raw};
   return show(ui("Recuperar Depósitos y Diario"),("<p>"+ui("Marca las secciones que quieres copiar a tu cuenta. No se sobrescriben fichas existentes ni se incluyen códigos privados.")+"</p>")+
    (deposits?("<label class=\"check line\"><input type=\"checkbox\" data-copy-legacy=\"depots\">"+ui("Depósitos antiguos")+"</label>"):'')+
    (diary?("<label class=\"check line\"><input type=\"checkbox\" data-copy-legacy=\"diary\">"+ui("Diario antiguo")+" (")+diary+')</label>':''),'copy-legacy-confirm',ui("Copiar a mi cuenta"));
  }
  if(a==='copy-legacy-confirm'&&copyLegacy)return run(async g=>{
   const target=pending,d=doc.querySelector('#hx-drive-dialog[open]');
   if(!target||!d)return;
   const selected=[...d.querySelectorAll('[data-copy-legacy]:checked')].map(el=>el.dataset.copyLegacy);
   if(await copyLegacy(selected,target.guestRaw)&&g===serial)close();
  });
  if(a==='copy-guest'&&guestSnapshot&&copySelected){
   const guest=guestSnapshot(),active=getSnapshot().state,used=new Set(active.projects.map(p=>p.id));
   const available=guest.state.projects.filter(p=>!used.has(p.id));
   const legacy=guestLegacyCounts?.(active,guest.state);
   if(!available.length&&!legacy?.depots&&!legacy?.diary)
    return show(ui("Copiar datos de invitado"),("<p>"+ui("No hay datos nuevos de invitado para copiar desde este dispositivo.")+"</p>"),'close',ui("Listo"));
   pending={guestRaw:guest.raw,projectIds:available.map(p=>p.id)};
   const list=available.map((p,i)=>'<label class="check line"><input type="checkbox" data-copy-index="'+i+'"><span>'+esc(p.name)+ui(' · Guerra ')+esc(p.war)+' · '+(p.done?ui("Terminado"):ui("Activo"))+'</span></label>').join('');
   const extra=(legacy?.depots?("<label class=\"check line\"><input type=\"checkbox\" data-copy-guest-section=\"depots\">"+ui("Depósitos de invitado")+"</label>"):'')+
    (legacy?.diary?("<label class=\"check line\"><input type=\"checkbox\" data-copy-guest-section=\"diary\">"+ui("Diario de invitado")+" (")+legacy.diary+')</label>':'');
   return show(ui("Copiar datos de invitado"),("<p>"+ui("Estos datos solo están en este dispositivo. Marca lo que quieras llevar a tu cuenta. Los originales se quedan aquí; los códigos privados no se copian.")+"</p>")+
    (list?("<h3>"+ui("Proyectos")+"</h3><div class=\"hx-copy-projects\">")+list+'</div>':'')+extra,'copy-guest-confirm',ui("Copiar selección"));
  }
  if(a==='copy-guest-confirm'&&copySelected)return run(async g=>{
   const target=pending,d=doc.querySelector('#hx-drive-dialog[open]');
   if(!target||!d)return;
   const selected=[...d.querySelectorAll('[data-copy-index]:checked')].map(el=>target.projectIds[Number(el.dataset.copyIndex)]).filter(Boolean);
   const legacy=guestLegacyCounts?[...d.querySelectorAll('[data-copy-guest-section]:checked')].map(el=>el.dataset.copyGuestSection):[];
   if(await copySelected(selected,target.guestRaw,legacy)&&g===serial)close();
  });
  if(a==='first'){
   const data=local();
   pending={fingerprint:driveFingerprint(data),pause:readPause()};
   return show(ui("Activar guardado automático"),("<p>"+ui("Se guardará en la carpeta de HEXLOG de tu Drive:")+" <strong>")+esc(textSummary(data))+("</strong>.</p><p>"+ui("Después, los cambios de estos apartados se guardarán automáticamente mientras tu sesión de Google esté activa. Puedes cerrar sesión cuando quieras.")+"</p>"),'first-confirm',ui("Guardar y sincronizar"));
  }
  if(a==='first-confirm')return run(async g=>{
   if(!pending||(pending.fingerprint!==driveFingerprint(local())||pending.pause!==readPause()))throw Error(ui("Tus datos cambiaron. Vuelve a abrir la confirmación para revisar la copia."));
   if(!(await refresh(g)))return;
   if(cloud.length||base)throw Error(ui("Ya hay una copia en Drive. Revisa los datos antes de continuar."));
   if(!pending||(pending.fingerprint!==driveFingerprint(local())||pending.pause!==readPause()))throw Error(ui("Tus datos cambiaron. Vuelve a abrir la confirmación para revisar la copia."));
   await push(g,{first:true,allowPause:pending.pause});if(g===serial)close();
  });
  if(a==='preview'&&cloud.length===1){
   const data=cloud[0].data;
   const section=(title,rows,render)=>'<details'+(title===ui('Diario de guerra')?' open':'')+'><summary>'+title+' ('+rows.length+')</summary>'+
    (rows.length?'<ul>'+rows.slice(-75).reverse().map(row=>'<li>'+esc(render(row))+'</li>').join('')+'</ul>':("<p class=\"muted\">"+ui("Sin registros.")+"</p>"))+
    (rows.length>75?("<small>"+ui("Se muestran los últimos 75.")+"</small>"):'')+'</details>';
   const view=show(ui("Vista temporal de Drive"),("<p>"+ui("Esta vista no se guarda en el navegador. Si estás en un equipo compartido, cierra sesión al terminar.")+"</p>")+
    section(ui("Diario de guerra"),data.diary,e=>e.quantity+' × '+e.name+' · '+ui({built:'Construido',destroyed:'Destruido','partisan-destroyed':'Baja partisana',stolen:'Robado'}[e.type]||'Registro')+' · '+(e.world||'ABLE')+' '+e.war)+
    section(ui("Proyectos"),data.projects,p=>p.name+ui(' · Guerra ')+p.war)+
    section(ui("Depósitos"),data.depotPiles.length?data.depotPiles:data.depots,p=>p.stockpile+' · '+p.location),'close',ui("Cerrar vista"));
   view.querySelector('.actions > button:first-child')?.remove();return;
  }
  if(a==='pull'&&cloud.length===1){
   const snapshot=getSnapshot();
   pending={raw:snapshot.raw,driveId:cloud[0].id};
   return show(ui("Abrir copia de Drive"),'<p>Drive: <strong>'+esc(textSummary(cloud[0].data))+("</strong>.</p><p>"+ui("Se sustituirán los proyectos, depósitos y el diario de")+" <strong>"+ui("esta libreta de Google en el navegador")+"</strong>"+ui(". La libreta de invitado no se modifica. La copia de Drive no cambia. Si quieres conservar tus proyectos y ajustes locales, cancela y exporta un JSON. Ese archivo no incluye los depósitos ni el Diario de guerra.")+"</p>"),'pull-confirm',ui("Abrir copia de Drive"));
  }
  if(a==='pull-confirm')return run(async g=>{
   const target=pending;
   if(!target||!(await refresh(g)))return;
   if(cloud.length!==1||cloud[0].id!==target.driveId)throw Error(ui("La copia de Drive cambió. Vuelve a abrir la confirmación."));
   const v=cloud[0];
   if(await saveCloud(n=>{if(g!==serial||!connected())throw Error(ui("La sesión ya no está activa."));return applyDriveData(n,v.data);},target.raw)&&g===serial){
    base=saved(v,v.data);rememberClean(v.id,v.data);auto=!readPause();message=ui("Copia de Drive abierta en este navegador.");close();
   }
  });
  if(a==='erase'){
   pending={ids:entries.map(f=>f.id).sort().join(',')};
   return show(ui("Borrar todas las copias de HEXLOG en Drive"),("<p>"+ui("No se pueden recuperar desde HEXLOG. Lo guardado en este navegador seguirá aquí y se detendrá la sincronización.")+"</p>"),'erase-confirm',ui("Borrar de Drive"),{danger:true});
  }
  if(a==='erase-confirm')return run(async g=>{
   const target=pending;
   if(!target||!(await refresh(g)))return;
   if(entries.map(f=>f.id).sort().join(',')!==target.ids)throw Error(ui("Drive cambió. Vuelve a abrir la confirmación."));
   auto=false;
   for(const f of entries){if(g!==serial)return;await api.remove(f);}
   disconnect();message=ui("Se borraron las copias de Drive. La libreta de esta cuenta sigue en este navegador.");paint();
  });
  if(/^export:\d+$/.test(a)){
   const record=cloud[Number(a.slice(7))];
   if(record)download(JSON.stringify(applyDriveData(initial(),record.data),null,2),'hexlog-drive-version-'+(Number(a.slice(7))+1)+'.json');
  }
 }
 function pause(){clearTimeout(timer);auto=false;message=ui("Sincronización pausada. Los cambios se guardan en la libreta local de la cuenta.");paintAccount();}
 const temporaryPreviewAvailable=()=>Boolean(temporary&&accountStatus().mode==='temporary'&&cloud.length===1);
 return {html,schedule,action,close,enabled,paintAccount,accountStatus,connected,pause,refreshVisible,restoreTab,temporaryPreviewAvailable};
}
