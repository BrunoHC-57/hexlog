import {makeActiveWar,readWarFollow,writeWarFollow,WAR_FOLLOW_KEY,WAR_REFRESH_MS} from './active-war.mjs?v=0.1.102';
import {renderNotice,noticeLinkText} from './notices.mjs?v=0.3.0';
import {mountFeedback} from './feedback.mjs?v=0.3.0';
import {makeTranslator,ui,uiLanguage,readLanguage,writeLanguage,formatUI} from './i18n.mjs?v=0.1.83';
import {makeTabSession} from './tab-session.mjs?v=0.1.71';
import {GUEST_WORKSPACE,accountWorkspaceKey,workspaceStore,copyGuestProjects,copyLegacyAccountRows,legacyTransferCounts,workspaceDigest} from './account-workspace.mjs?v=0.1.73';
import {makeDrivePanel} from './drive-panel.mjs?v=0.1.96';
import {makeIdeaBudgets,setIdeaMaterial,suggestIdeas,openIdeaCalculation} from './ideas.mjs?v=0.1.87';
import {inlineSiteName,siteArtCredits} from './site-icon-art.mjs?v=0.1.87';
import {captureProjectContext,checkProjectContext} from './project-dialog.mjs';
import {chassisFor,chassisSitePhrase} from './chassis.mjs';
import {catalogPickerLabel,materialPickerName,materialPickerLabels,productRole} from './picker-presentation.mjs?v=0.1.78';
import {renderOperation,makeOperationDrafts,addOperationLine,changeOperationRoute,operationProjectFields,operationGroups,operationQuantity,batchPacks,MAX_OPERATION_UNITS,displayedRoutes} from './calculator.mjs?v=0.1.87';
import {materials,products,recipes,catalogMeta} from './catalog.mjs';
import {plan,cargo,productRoute,materialRecipe} from './core.mjs';
import {initial,PROJECT_MATERIAL_CAP,PROJECT_CREATE_LIMIT,validate,id,switchProfile,recordContainer,containerCount,projectRecorded,recordProjectMaterial} from './state.mjs?v=0.1.69';
import {mountVehiclePicker} from './vehicle-picker.mjs?v=0.1.87';
import {smallAmmoSources} from './roles-small-ammo.mjs';
import {navalRoleSources} from './roles-naval.mjs?v=0.1.6';
import {airLandRoleSources} from './roles-air-land.mjs';
import {navalBill} from './naval-bill.mjs';
import {fabricationGroups,farmGroups} from './catalog-groups.mjs';
import {isFarmMaterial,projectMaterials,packedLiquid,toQuantity,projectConversion,convertProjectMaterial} from './project-tools.mjs';
import {renderProjectProduction} from './project-production.mjs?v=0.1.87';
import {depotIconFor,inlineItemName} from './depot-icons.mjs?v=0.3.0';
import {renderDepots} from './depots.mjs?v=0.1.87';
import {renderExtras} from './extras.mjs?v=0.1.87';
const main=document.querySelector('main'),nav=document.querySelector('nav'),menu=document.querySelector('#hamb');
// Keep the Ideas prototype available for future development, not in the first release.
const IDEAS_ENABLED=false;
document.documentElement.lang=readLanguage();
const t=(key,values)=>makeTranslator(uiLanguage())(key,values);
const labels={projects:'▤',calc:'▦',stock:'⬡',...(IDEAS_ENABLED?{ideas:'◇'}:{}),map:'⌖',diary:'▱',settings:'⚙'};
function shellLanguage(){
 feedback.refresh();
 for(const kind of ['privacy','credits']){
  const noticeLink=document.querySelector('#hx-'+kind+'-link');
  if(noticeLink)noticeLink.textContent=noticeLinkText(uiLanguage(),kind);
 }
 const en=uiLanguage()==='en';
 const creatorCredit=document.querySelector('#creator-credit');
 if(creatorCredit)creatorCredit.textContent=(en?'By ':'Por ')+'bRUCTALION';
 document.title='HEXLOG · '+ui('Logística de Foxhole');
 for(const [id,caption] of [['faction-label','Facción activa'],['brand-caption','Logística de Foxhole'],['skip-link','Saltar al contenido'],['hx-account-settings','Ver configuración']]){
  const el=document.querySelector('#'+id);if(el)el.textContent=ui(caption);
 }
 const buildCaption=document.querySelector('#build-caption');
 if(buildCaption)buildCaption.textContent=ui('Proyecto no oficial')+' · v0.3.0';
 document.querySelector('#language-es')?.setAttribute?.('aria-pressed',String(!en));
 document.querySelector('#language-en')?.setAttribute?.('aria-pressed',String(en));
 document.querySelector('#sidebar')?.setAttribute?.('aria-label',ui('Navegación lateral'));
 nav.setAttribute?.('aria-label',ui('Secciones'));
 document.querySelector('#veil')?.setAttribute?.('aria-label',ui('Cerrar menú'));
 document.querySelector('#hx-account-logout')?.setAttribute?.('aria-label',ui('Cerrar sesión'));
 document.querySelector('#hx-account-logout')?.setAttribute?.('title',ui('Cerrar sesión'));
 document.querySelector('#hx-account-menu summary')?.setAttribute?.('aria-label',ui('Opciones de cuenta'));
 document.querySelector('#hx-account-menu summary')?.setAttribute?.('title',ui('Opciones de cuenta'));
 menu.setAttribute?.('aria-label',t(document.body?.classList?.contains?.('drawer')?'nav.close':'nav.open'));
}
const guestStore=workspaceStore(GUEST_WORKSPACE);
let followsWar=readWarFollow(globalThis.localStorage);
let warApplying=false;
const able=makeActiveWar({storage:globalThis.localStorage,onUpdate:()=>{paintWarStatus();void applyFollowingWar();}});
const accountOnlyRoutes=new Set(['stock','diary']);
const tabSession=makeTabSession();
let stateStore=guestStore;
let state,storageRaw;let loadError='';
try{const snapshot=stateStore.read();state=snapshot.state;storageRaw=snapshot.raw}catch{state=initial();loadError='No pude leer el guardado anterior. Importa una copia desde Ajustes si tienes una.'}
let route='projects',selected='',other=false,lastUndo=null,timer,remoteRenderPending=false;
const feedback=mountFeedback({links:document.querySelector('#hx-feedback-links'),dialog:document.querySelector('dialog#hx-feedback'),language:uiLanguage,route:()=>route,version:'0.3.0'});
let calcDrafts=makeOperationDrafts();
const ideaBudgets=makeIdeaBudgets();
const ideaBudget=()=>ideaBudgets.forScope(state.faction,state.war);
let calc=calcDrafts.forFaction(state.faction);
const fmt=formatUI, esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const roleSources=[...new Set([...navalRoleSources,...airLandRoleSources,...smallAmmoSources])];
const mat=k=>materials[k]?materialPickerLabels(k,materials[k],uiLanguage()).title:k, unit=k=>ui(materials[k]?.unit||'ud.'), factionName=f=>f==='warden'?'Warden':f==='common'?ui('Común'):'Colonial';
function visibleProduct(id,p){
 const label=catalogPickerLabel(id,p);
 if(uiLanguage()!=='en')return label;
 return {...label,title:label.title.split(' · ').map(piece=>ui(piece)).join(' · '),ammo:label.ammo.split(' + ').map(piece=>ui(piece)).join(' + '),role:[label.role,label.title].filter(Boolean).join(' ')};
}
const materialName=k=>inlineItemName(mat(k),k);
const productIconItem=k=>Object.hasOwn(products,k)?catalogPickerLabel(k,products[k]).canonical:null;
const countText=(k,n)=>`${fmt(n)} ${unit(k)}`;
const num=v=>{const n=Number(v);if(!Number.isSafeInteger(n)||n<1||n>1e8)throw Error('Introduce un número entero entre 1 y 100.000.000.');return n};
function notice(text){const node=document.querySelector('#toast');node.textContent=ui(typeof text==='string'?text:'');clearTimeout(timer);timer=setTimeout(()=>node.textContent='',4000)}
function useWorkspace(scope){
 const target=scope===GUEST_WORKSPACE?guestStore:workspaceStore(scope);
 let snapshot;
 try{snapshot=target.read();}catch(e){if(scope!==GUEST_WORKSPACE)throw e;snapshot={state:initial(),raw:null};loadError='No pude leer tu libreta de invitado.';}
 if(stateStore===target)return;
 stateStore=target;lastUndo=null;remoteRenderPending=false;selected='';other=false;
 calcDrafts=makeOperationDrafts();adoptSnapshot(snapshot);calc=calcDrafts.forFaction(state.faction);
 document.querySelector('dialog')?.remove();
 render();
 queueMicrotask(()=>{void applyFollowingWar();});
}
function guardWorkspace(target){
 if(target!==stateStore||(target!==guestStore&&!drivePanel.connected()))throw Error('Cambió la libreta activa. No se guardaron esos cambios.');
}
function adoptSnapshot(snapshot){
 const changedFaction=state.faction!==snapshot.state.faction;
 state=snapshot.state;storageRaw=snapshot.raw;
 if(changedFaction){other=false;calc=calcDrafts.forFaction(state.faction);}
}
function renderRemoteWhenIdle(){
 if(!remoteRenderPending||document.querySelector('dialog[open]'))return;
 const active=document.activeElement;
 if(main.contains(active)&&active?.matches('input:not([type="checkbox"]):not([type="radio"]), select, textarea, [contenteditable="true"]'))return;
 remoteRenderPending=false;render();
}
function refreshFromStorage(){
 const snapshot=stateStore.read();
 if(snapshot.raw===storageRaw)return;
 const warnUndo=Boolean(lastUndo);
 lastUndo=null;adoptSnapshot(snapshot);remoteRenderPending=true;
 renderRemoteWhenIdle();drivePanel.schedule();
 if(warnUndo)notice('Otra pestaña guardó cambios. Ya no puedes deshacer tu último cambio.');
}
window.addEventListener('storage',event=>{
 if((event.key!==stateStore.key&&event.key!==null)||(event.storageArea&&event.storageArea!==globalThis.localStorage))return;
 try{refreshFromStorage();}catch{/* Preserve the visible state if the external save cannot be read. */}
});
document.addEventListener('focusout',()=>{if(remoteRenderPending)setTimeout(renderRemoteWhenIdle,0);setTimeout(refreshFollowingWar,0);});
async function commit(fn,{undo=false,allowUnreadable=false,expectedRaw,onError=notice,skipSync=false}={}){
 const target=stateStore;
 try{
  const {snapshot,prior}=await target.transact(n=>{guardWorkspace(target);return fn(n);},{allowUnreadable,expectedRaw});
  if(target!==stateStore)return false;
  adoptSnapshot(snapshot);remoteRenderPending=false;
  lastUndo=undo&&prior?{expected:snapshot.raw,prior}:null;
  render();if(!skipSync)drivePanel.schedule();return true;
 }catch(e){
  try{refreshFromStorage();}catch{/* Import is the only explicit recovery path. */}
  onError(e.message||'No se pudo guardar.');return false;
 }
}
async function undo(){
 if(!lastUndo)return;
 const {expected,prior}=lastUndo;
 try{
  const target=stateStore;
  const {undone,snapshot}=await target.undo(expected,prior,()=>guardWorkspace(target));
  if(target!==stateStore)return;
  adoptSnapshot(snapshot);lastUndo=null;remoteRenderPending=false;render();
  if(undone)drivePanel.schedule();
  notice(undone?'Último cambio deshecho.':'Otra pestaña guardó cambios. No se deshizo nada.');
 }catch{notice('No se pudo deshacer.');}
}
const drivePanel=makeDrivePanel({
 tabSession,digest:workspaceDigest,
 mayPull:()=>!document.querySelector('dialog[open]')&&!document.activeElement?.matches?.('input, textarea, select, [contenteditable="true"]'),
 readClean:()=>{try{return stateStore===guestStore?null:JSON.parse(globalThis.localStorage.getItem(stateStore.key+'.drive-clean')??'null');}catch{return null;}},
 writeClean:(id,fingerprint)=>{
  const target=stateStore;
  if(target===guestStore)return;
  void workspaceDigest(fingerprint).then(hash=>{
   if(stateStore!==target||globalThis.localStorage.getItem(target.key+'.drive-head')!==id)return;
   globalThis.localStorage.setItem(target.key+'.drive-clean',JSON.stringify({id,hash}));
  }).catch(()=>{});
 },
 getSnapshot:()=>stateStore.read(),
 enterCachedWorkspace:scope=>useWorkspace(scope),
 enterWorkspace: async(permissionId,stillValid,expectedScope)=>{
  const scope=await accountWorkspaceKey(permissionId);
  if(!stillValid())return false;
  if(expectedScope&&scope!==expectedScope)throw Object.assign(Error('La cuenta devuelta por Google no coincide con esta sesión. Vuelve a conectar.'),{code:'identity'});
  if(stateStore.scope!==scope)useWorkspace(scope);
  return scope;
 },
 leaveWorkspace:()=>useWorkspace(GUEST_WORKSPACE),
 guestSnapshot:()=>guestStore.read(),
 readHead:()=>{try{return stateStore===guestStore?null:globalThis.localStorage.getItem(stateStore.key+'.drive-head');}catch{return null;}},
 rememberHead:id=>{try{if(stateStore!==guestStore)globalThis.localStorage.setItem(stateStore.key+'.drive-head',id);}catch{/* Sync still works without local metadata. */}},
 readPause:()=>stateStore===guestStore?null:stateStore.read().state._hexlogDrivePause??null,
 releasePause:marker=>commit(n=>{if(n._hexlogDrivePause!==marker)throw Error('La pausa cambió en otra pestaña.');delete n._hexlogDrivePause;},{skipSync:true,onError:()=>{}}),
 guestLegacyCounts:legacyTransferCounts,
 offerGuestTransfer:resumed=>{
  try{
   const key=stateStore.key+'.guest-transfer-v1';
   if(globalThis.localStorage.getItem(key)==='seen'&&resumed)return false;
   globalThis.localStorage.setItem(key,'seen');return true;
  }catch{return !resumed;}
 },
 copySelected:(ids,guestRaw,legacy=[])=>commit(n=>{
  const snapshot=guestStore.read();
  if(snapshot.raw!==guestRaw)throw Error('La libreta de invitado cambió. Vuelve a abrir la lista.');
  if(!ids.length&&!legacy.length)throw Error('Marca al menos una ficha o sección.');
  if(ids.length)copyGuestProjects(n,snapshot.state,ids);
  if(legacy.length)copyLegacyAccountRows(n,snapshot.state,legacy);
 },{undo:true,onError:message=>{throw Error(message);}}),
 copyLegacy:(keys,guestRaw)=>commit(n=>{
  const snapshot=guestStore.read();
  if(snapshot.raw!==guestRaw)throw Error('La libreta de invitado cambió. Vuelve a abrir la lista.');
  copyLegacyAccountRows(n,snapshot.state,keys);
 },{undo:true,onError:message=>{throw Error(message);}}),
 saveCloud:(apply,expectedRaw)=>commit(apply,{expectedRaw,undo:true,skipSync:true,onError:message=>{throw Error(message);}}),
 download:(text,name)=>downloadLocalBackup(text,name),
 onConnectError:notice,
 onConnectionChange:()=>{
  paintProjectQuota();
  if(accountOnlyRoutes.has(route)&&!drivePanel.connected())renderAccountGate();
 }
});
document.addEventListener('click',e=>{
 const action=e.target.closest('[data-drive]');
 if(action&&!action.disabled)drivePanel.action(action.dataset.drive).catch(error=>notice(error.message));
});
const liveBrowser=location.protocol!=='file:';
function warStatusLabel(){
 const en=uiLanguage()==='en';
 const {war,status}=able.snapshot();
 if(!followsWar)return en?'Manual selection.':'Selección manual.';
 if(status==='live'&&war===state.war)return en?'Following the current ABLE war.':'Siguiendo la guerra actual de ABLE.';
 if(status==='live'&&war!==state.war)return en?'New war detected. It will update when you finish editing.':'Nueva guerra detectada. Se actualizará al terminar de editar.';
 if(status==='unavailable')return en?'War API unavailable. Using the last available war.':'War API no disponible. Se conserva la última guerra disponible.';
 return en?'Checking the current ABLE war…':'Consultando la guerra actual de ABLE…';
}
function paintWarStatus(){
 if(route!=='settings')return;
 const label=main.querySelector('[data-war-follow-status]');
 if(label)label.textContent=warStatusLabel();
}
async function applyFollowingWar(){
 if(!liveBrowser||!followsWar||warApplying||document.hidden)return;
 const confirmed=able.snapshot().war;
 if(!confirmed||state.war===confirmed)return;
 if(document.querySelector('dialog[open]'))return;
 const active=document.activeElement;
 if(active&&main.contains(active)&&active.matches?.('input:not([type="checkbox"]):not([type="radio"]), select, textarea, [contenteditable="true"]'))return;
 warApplying=true;
 try{
  await commit(n=>{
   if(!followsWar||able.snapshot().war!==confirmed)throw Error('Changed war preference');
   switchProfile(n,n.faction,confirmed);
  },{skipSync:true,expectedRaw:storageRaw,onError:()=>{}});
 }finally{warApplying=false;paintWarStatus();}
}
function refreshFollowingWar(){
 if(!liveBrowser||!followsWar||document.hidden)return;
 void able.refresh();
 void applyFollowingWar();
}
function chooseWarFollow(value){
 followsWar=value;
 writeWarFollow(globalThis.localStorage,value);
 render();
 refreshFollowingWar();
}
window.addEventListener('storage',e=>{
 if(e.key!==WAR_FOLLOW_KEY)return;
 followsWar=readWarFollow(globalThis.localStorage);
 render();refreshFollowingWar();
});
window.addEventListener('online',refreshFollowingWar);
window.addEventListener('focus',refreshFollowingWar);
window.addEventListener('pageshow',refreshFollowingWar);
document.addEventListener('visibilitychange',refreshFollowingWar);
document.addEventListener('close',()=>setTimeout(refreshFollowingWar,0),true);
document.addEventListener('focusout',()=>{if(followsWar&&able.snapshot().war!==state.war)setTimeout(refreshFollowingWar,0);});
if(liveBrowser)globalThis.setInterval(refreshFollowingWar,WAR_REFRESH_MS);
let driveRefreshTimer;
function queueDriveRefresh(){
 if(!liveBrowser||document.hidden)return;
 clearTimeout(driveRefreshTimer);
 driveRefreshTimer=setTimeout(()=>{
  if(!document.hidden){drivePanel.restoreTab();drivePanel.refreshVisible();}
 },200);
}
window.addEventListener('online',()=>{drivePanel.schedule();queueDriveRefresh();});
window.addEventListener('focus',queueDriveRefresh);
window.addEventListener('pageshow',queueDriveRefresh);
document.addEventListener('visibilitychange',queueDriveRefresh);
document.addEventListener('focusout',e=>{if(e.target.matches?.('input,textarea,select,[contenteditable="true"]'))queueDriveRefresh();});
document.addEventListener('close',queueDriveRefresh,true);
if(liveBrowser)globalThis.setInterval(queueDriveRefresh,8000);
const accountButton=document.querySelector('#hx-account');
const accountMenu=document.querySelector('#hx-account-menu');
function focusDrivePanel(){
 const panel=document.querySelector('#hx-drive-panel');
 if(panel){panel.focus({preventScroll:true});panel.scrollIntoView({block:'start'});}
}
function openAccountSettings(){
 accountMenu.open=false;
 if(route==='settings'){drawer(false);focusDrivePanel();return;}
 window.addEventListener('hashchange',focusDrivePanel,{once:true});setRoute('settings');
}
document.querySelector('#hx-account-settings').onclick=openAccountSettings;
document.addEventListener('pointerdown',e=>{if(accountMenu.open&&!accountMenu.contains(e.target))accountMenu.open=false;});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&accountMenu.open){e.stopImmediatePropagation();accountMenu.open=false;accountMenu.querySelector('summary').focus();}
});
accountButton.onclick=()=>{
 accountMenu.open=false;
 const {mode}=drivePanel.accountStatus();
 if(drivePanel.enabled&&['local','expired'].includes(mode)){
  drivePanel.action('begin').catch(error=>notice(error.message));return;
 }
 openAccountSettings();
};
function setRoute(next){if(!Object.hasOwn(labels,next))next='projects';if(location.hash===`#${next}`){route=next;render()}else location.hash=next}
function drawer(show){document.body.classList.toggle('drawer',show);document.querySelector('#veil').hidden=!show;menu.setAttribute('aria-expanded',String(show));menu.setAttribute('aria-label',t(show?'nav.close':'nav.open'));if(show)nav.querySelector('[aria-current]')?.focus()}
menu.onclick=()=>drawer(!document.body.classList.contains('drawer'));
document.querySelector('#veil').onclick=()=>{drawer(false);menu.focus()};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('drawer')){drawer(false);menu.focus()}});
const noticeRoutes=new Set(['privacy','credits']);
function routeFromLocation(){
 const requested=location.hash.slice(1);
 if(!IDEAS_ENABLED&&requested==='ideas')history.replaceState(null,'','#projects');
 return Object.hasOwn(labels,requested)||noticeRoutes.has(requested)?requested:'projects';
}
window.addEventListener('hashchange',()=>{const previous=route;route=routeFromLocation();if(route==='calc'&&previous!==route)calc.tab='direct';drawer(false);render();main.focus({preventScroll:true});window.scrollTo(0,0);queueDriveRefresh()});
const allowed=(p,f=state.faction)=>p.faction===f||p.faction==='common';
const viewFaction=()=>other?(state.faction==='colonial'?'warden':'colonial'):state.faction;
const picked=(v,k)=>String(v)===String(k)?' selected':'';
const qtyOptions=(obj,label)=>Object.entries(obj).map(([k,v])=>`<option value="${esc(k)}">${esc(label(v,k))}</option>`).join('');
const materialOptions=()=>qtyOptions(materials,v=>v.name);
function head(title,subtitle){return `<header class="page-head"><div><div class="kicker">${esc(t('app.notebook'))}</div><h1>${esc(title)}</h1><p class="muted">${esc(subtitle)}</p></div><span class="badge">${esc(t('war.number',{number:state.war}))}</span></header>`}
const button=(text,action,cls='',attrs='')=>`<button type="button" class="${cls}" data-action="${action}" ${attrs}>${esc(text)}</button>`;
const link=(text,page)=>`<a href="#${page}">${esc(text)}</a>`;
function duration(m){if(m==null)return ui("Sin tiempo estimado");if(m<1)return `${Math.max(1,Math.round(m*60))} s`;const n=Math.round(m);return n<60?`${n} min`:`${Math.floor(n/60)} h ${n%60} min`}
function cargoText(k,n){
 const c=cargo(k,n),m=materials[k];
 if(!c.capacity||!n)return countText(k,n);
 if(m.carrier==='Carga individual')return n===1?ui('1 carga individual'):fmt(n)+ui(' cargas individuales');
 const full=c.canister?c.transportFull:c.full, rest=c.canister?c.transportRemainder:c.remainder;
 const label=m.carrier==='Palé'?(full===1?ui("palé"):ui("palés")):(full===1?ui("contenedor"):ui("contenedores"));
 const loads=full?`${fmt(full)} ${label}${rest?` + ${countText(k,rest)}`:''}`:ui("1 carga parcial de {amount}",{amount:countText(k,rest)});
 return c.canister?`${loads} · ${fmt(c.canisters)} ${c.canisters===1?ui("bidón"):ui("bidones")}${ui(' completos')}${c.transportQuantity!==n?` (${fmt(c.transportQuantity)}${ui(' L a transportar')})`:''}`:loads;
}
function bagTable(bag,withCargo=false,uses={}){const rows=Object.entries(bag).filter(([,n])=>n>0);
 return rows.length?`<table class="table"><thead><tr><th>${ui("Material")}</th><th>${ui("Cantidad")}</th></tr></thead><tbody>${rows.map(([k,n])=>`<tr><td>${materialName(k)}${(uses[k]??[]).map(use=>` <small class="calc-material-use">${fmt(use.quantity)}${ui(' para fabricar ')}${fmt(use.count)} × ${inlineItemName(use.name,use.name)} ${esc(ui(chassisSitePhrase(use.site)))}</small>`).join('')}</td><td><span class="metric">${countText(k,n)}</span>${withCargo?`<br><small>${esc(cargoText(k,n))}</small>`:''}</td></tr>`).join('')}</tbody></table>`:`<p class="empty">${ui("No hay materiales en este desglose.")}</p>`;
}
function safePlan(items,choices,stock,production={},options={}){return plan(items,choices,Object.fromEntries(Object.entries(stock||{}).filter(([k])=>Object.hasOwn(materials,k))),production,options)}
function makeProject(name,fields={}){return {id:id(),name,war:state.war,faction:state.faction,items:{},choices:{},target:{},materials:{},tasks:[],done:false,version:catalogMeta.version,...fields}}
const GUEST_PROJECT_LIMIT=3;
function projectQuota(book=state){
 const signedIn=drivePanel.connected();
 const limit=signedIn?PROJECT_CREATE_LIMIT:GUEST_PROJECT_LIMIT;
 const active=book.projects.filter(project=>!project.done).length;
 return {signedIn,limit,active,full:active>=limit};
}
function projectLoginBonus({signedIn,limit}){
 return !signedIn&&drivePanel.enabled?ui('+{count} si inicias sesión',{count:PROJECT_CREATE_LIMIT-limit}):'';
}
function projectQuotaLabel(q){
 const {active,limit}=q, bonus=projectLoginBonus(q);
 return active+' '+ui(active===1?'activo':'activos')+' · '+ui('Límite: {limit}',{limit})+(bonus?' · '+bonus:'');
}
function paintProjectQuota(){
 const label=main.querySelector('[data-project-quota]');
 if(label)label.textContent=projectQuotaLabel(projectQuota());
}
function projectQuotaMessage(q){
 const {active,limit}=q, bonus=projectLoginBonus(q);
 return ui('Ya tienes {count} proyectos activos. ',{count:active})+ui('Límite: {limit}',{limit})+(bonus?' ('+bonus+ui(' con Google).'):'.')+ui(' Puedes seguir editándolos o marcar uno como terminado para hacer sitio.');
}
function checkProjectSpace(){
 const q=projectQuota();
 if(!q.full)return true;
 const offer=!q.signedIn&&drivePanel.enabled?button(ui("Iniciar sesión con Google"),'project-limit-login','primary'):'';
 document.querySelector('dialog')?.remove();
 const d=document.createElement('dialog');
 d.innerHTML=("<h2>"+ui("Límite de proyectos activos")+"</h2><p>")+esc(projectQuotaMessage(q))+'</p><div class="actions">'+offer+button(ui("Cerrar"),'close-dialog','subtle')+'</div>';
 d.setAttribute('aria-label',ui("Límite de proyectos activos"));
 document.body.append(d);d.showModal();return false;
}
async function addProject(p,dlg){
 const submit=dlg.querySelector('button[type="submit"]'), output=dlg.querySelector('[data-creation-error]');
 if(submit.disabled)return false;
 submit.disabled=true;
 try{
  const saved=await commit(n=>{
   checkProjectContext(n,dlg.projectContext);
   const confirmedWar=able.snapshot().war;
   if(followsWar&&confirmedWar&&n.war!==confirmedWar)
    throw Error(uiLanguage()==='en'?'The active war has changed. Close and reopen the project to use the new war.':'Ha cambiado la guerra activa. Cierra y vuelve a abrir el proyecto para usar la nueva.');
   const q=projectQuota(n);
   if(q.full)throw Error(projectQuotaMessage(q));
   n.projects.push(p);
  },{onError:message=>{output.hidden=false;output.textContent=ui(message)}});
  if(saved){
   if(dlg.open)closeDialog();
   selected=p.id;setRoute('projects');return true;
  }
  return false;
 }finally{submit.disabled=false;}
}
function renderCalc(){
 const f=viewFaction();
 const rival=factionName(state.faction==='colonial'?'warden':'colonial');
 const header=head(t('nav.calc'),other?ui("Calcula con el catálogo de la otra facción. Estas listas no se pueden guardar como proyectos."):ui("Calcula qué materiales necesitas para fabricar vehículos, munición y suministros."));
 const browse=`<div class="actions calc-catalogue-switch">${button(other?ui('Volver a mi facción'):ui('Consultar catálogo: {faction}',{faction:rival}),'calc-browse','subtle')}</div>`;
 return renderOperation(main,calc,{header:header+browse,factionName:factionName(f),readOnly:other,itemLabel:visibleProduct,renderBag:bagTable});
}
function calcAddFields(key){
 const p=products[key];if(!p)return '';
 const packs=batchPacks(key),routes=displayedRoutes(p);
 return `<div class="fields"><label class="field"><span>${p.unit==='L'?ui("Cantidad (L)"):ui("Cantidad")}</span><input name="amount" type="number" min="1" max="${MAX_OPERATION_UNITS}" inputmode="numeric" required value="1"></label>
 ${packs.length?`<label class="field"><span>${ui("Formato")}</span><select name="pack"><option value="1">${ui("Unidades")}</option>${packs.map(x=>`<option value="${x.size}">${esc(ui(x.name))} (${fmt(x.size)} ${ui("ud.")})</option>`).join('')}</select></label>`:''}</div>
 ${routes.length>1?`<label class="field"><span>${ui("Dónde fabricar")}</span><select name="production">${routes.map(r=>`<option value="${esc(r.id)}"${r.id===calc.lines.findLast(line=>line.productId===key)?.routeId?' selected':''}>${esc(ui(r.name||r.site))}</option>`).join('')}</select></label>`:`<small>${esc(ui(productRoute(key).site))}</small>`}`;
}
function openCalcAdd(){
 const groups=operationGroups(viewFaction()).map(g=>({label:ui(g.label),entries:g.entries.map(([k,p])=>{const label=visibleProduct(k,p);return {key:k,...label,icon:depotIconFor(label.canonical,'unit'),role:`${label.role} ${p.name} ${g.label}`};})}));
 const dlg=dialog(ui("Añadir a la calculadora"),'add-item',`<div data-calc-picker></div><p data-calc-choice class="muted">${ui("Selecciona un ítem de la lista para añadirlo.")}</p><div class="stack" data-calc-fields></div>`,ui("Añadir"));
 const submit=dlg.querySelector('button[type="submit"]');
 const memo=dlg.querySelector('[data-calc-choice]');
 const fields=dlg.querySelector('[data-calc-fields]');
 submit.disabled=true;
 dlg.calcPicker=mountVehiclePicker(dlg.querySelector('[data-calc-picker]'),groups,{requireSelection:true,clearSelectionOnFilter:true,alwaysOpen:true,foldGroups:true,searchLabel:ui("Buscar ítem, vehículo o munición"),onChange:key=>{
  submit.disabled=!key;
  memo.hidden=!!key;
  fields.innerHTML=calcAddFields(key);
 }});
 dlg.querySelector('input[type="search"]')?.focus();
 const isBackdrop=e=>{
  if(e.target!==dlg)return false;
  const r=dlg.getBoundingClientRect();
  return e.clientX<r.left||e.clientX>=r.right||e.clientY<r.top||e.clientY>=r.bottom;
 };
 let fromBackdrop=false;
 dlg.addEventListener('pointerdown',e=>{fromBackdrop=isBackdrop(e)});
 dlg.addEventListener('click',e=>{if(fromBackdrop&&isBackdrop(e))closeDialog();fromBackdrop=false});
 dlg.addEventListener('close',()=>dlg.remove(),{once:true});
}
function projectData(p){const stock=projectRecorded(p);if(!Object.keys(p.items).length){let missing={};for(const [k,n] of Object.entries(p.target))missing[k]=Math.max(0,n-(stock[k]||0));return {stock,direct:p.target,missing,steps:[]}}return {stock,...safePlan(p.items,p.choices||{},stock,p.productChoices||{},{includeChassis:p.includeChassis===true,lines:p.productionLines})}}
const chosenLoads=new Map();
const openedRefined=new Set();
const openedConversion=new Set();
const chosenConversion=new Map();
const openedProduction=new Set();
const sortedMaterials=keys=>keys.filter(k=>Object.hasOwn(materials,k)).sort((a,b)=>materials[a].name.localeCompare(materials[b].name,'es'));
function liquidText(k,n){
 const x=packedLiquid(k,n);if(!x)return '';
 const b=x.full===1?ui("bidón"):ui("bidones");
 return `${fmt(x.full)} ${b}${x.partial?` + ${fmt(x.partial)} L`:''} · ${fmt(x.per)} ${ui('L/bidón')}`;
}
function projectQty(k,n){
 const text=liquidText(k,n);
 return `<span class="nowrap">${countText(k,n)}</span>${text?`<span class="project-pack muted">${esc(text)}</span>`:''}`;
}
function buildPickerGroups(){
 return fabricationGroups(state.faction).map(g=>({label:ui(g.label),entries:g.entries.map(([k,p])=>{
  const label=visibleProduct(k,p);
  return {key:k,...label,icon:depotIconFor(label.canonical,'unit'),role:`${label.role} ${p.name} ${g.label}`};
 })}));
}
function farmOptions(){return farmGroups().map(g=>`<optgroup label="${esc(ui(g.label))}">${pickerOptions(g.keys,'salvage',true)}</optgroup>`).join('')}
function chassisLabel(k){
 const base=chassisFor(k);
 return base?catalogPickerLabel(base,products[base]).canonical:products[k]?.baseVehicle;
}
function chassisModeOptions(included){
 return `<option value="include"${picked('include',included?'include':'reference')}>${ui("Incluir sus materiales")}</option>
 <option value="reference"${picked('reference',included?'include':'reference')}>${ui("Solo indicar el vehículo base")}</option>`;
}
function buildHint(k){
 const p=products[k];if(!p)return '';
 const base=chassisLabel(k);
 return `<small>${ui('Estación: ')}${inlineSiteName(ui(p.site),p.site)}.</small>${base?`<label class="field"><span>${ui('Vehículo base:')} <strong>${esc(base)}</strong></span><select name="chassis-mode">${chassisModeOptions(true)}</select></label>`:''}`;
}
function projectChassisPanel(p,d){
 const upgraded=(d.products||[]).filter(row=>products[row.id]?.baseVehicle);
 if(!upgraded.length)return '';
 const bases=upgraded.map(row=>{
  const baseId=chassisFor(row.id),base=row.chassis?.[0];
  const site=baseId?ui(chassisSitePhrase(productRoute(baseId).site)):'';
  const inputs=p.includeChassis&&base?.inputs?Object.entries(base.inputs).map(([k,n])=>`${fmt(n)} ${mat(k)}`).join(' · '):'';
  return `<li><strong>${fmt(row.produced)} × ${inlineItemName(chassisLabel(row.id),productIconItem(baseId))}</strong>${site?` <small>${inlineSiteName(site,productRoute(baseId).site)}</small>`:''} <small>${ui('para ')}${inlineItemName(productIconItem(row.id),productIconItem(row.id))}</small>${p.includeChassis&&base?.unpriced?` <small>${ui("· sin precio verificado")}</small>`:''}${inputs?`<br><small class="muted">${ui("Solo el chasis: ")}${esc(inputs)}</small>`:''}</li>`;
 }).join('');
 const info=p.includeChassis?ui("Los materiales del vehículo base se suman a los de la mejora."):ui("Las tablas solo cuentan la mejora; el vehículo base sigue siendo necesario.");
 return `<div class="line"><h3>${upgraded.length===1?ui("Vehículo base"):ui("Vehículos base")}</h3><ul>${bases}</ul>
 ${!p.done?`<label class="field"><span>${ui('Cómo contar ')}${upgraded.length===1?ui("el vehículo base"):ui("los vehículos base")}</span><select data-change="project-chassis" data-k="${esc(p.id)}">${chassisModeOptions(p.includeChassis===true)}</select></label>`:''}
 <small>${esc(info)}</small></div>`;
}
function mountMaterialPickers(root){
 for(const select of root.querySelectorAll('select[data-material-picker]')){
  const host=document.createElement('div'), label=select.labels[0];
  const entry=o=>({key:o.value,title:o.textContent,role:materials[o.value]?materialPickerLabels(o.value,materials[o.value]).searchAliases.join(' '):'',icon:depotIconFor(o.value,'unit','Resource')});
  const loose=[...select.children].filter(el=>el.tagName==='OPTION').map(entry);
  const groups=[...(loose.length?[{label:ui('Materiales'),entries:loose}]:[]),
   ...[...select.children].filter(el=>el.tagName==='OPTGROUP').map(g=>({label:g.label,entries:[...g.children].map(entry)}))];
  select.after(host);
  mountVehiclePicker(host,groups,{defaultKey:select.value,labelledBy:label?.id,closeOnPick:true,
   foldGroups:groups.length>1,searchLabel:ui("Buscar material"),noOptionsLabel:ui("No hay materiales disponibles"),
   onChange:key=>{select.value=key;select.dispatchEvent(new Event('change',{bubbles:true}));}});
  select.hidden=true;
 }
}
function pickerOptions(keys,s,original=false){return keys.map(k=>`<option value="${esc(k)}"${picked(k,s)}>${esc(original&&uiLanguage()==='es'?materialPickerName(k,materials[k]):mat(k))}</option>`).join('')}
function loadFields(k){
 const m=materials[k],c=cargo(k,0);
 return `<label class="field"><span>${ui("Cantidad")}</span><input name="amount" type="number" min="1" max="100000000" inputmode="numeric" placeholder="${m.unit==='L'?ui("Ej. 300"):ui("Ej. 1250")}" required></label>
 ${c.canister?`<label class="field"><span>${ui("Unidad")}</span><select name="inputUnit" aria-label="${ui("Unidad")}"><option value="native">${ui("Litros")}</option><option value="canister">${ui("Bidones de {size} L",{size:fmt(c.canister)})}</option></select></label>`:''}
 <div class="actions project-actions"><button type="submit" class="primary">${ui("Añadir cantidad")}</button>${m.capacity?button(`+1 ${m.carrier==='Palé'?ui("palé"):m.carrier==='Carga individual'?ui("pieza"):ui("contenedor")} (${countText(k,m.capacity)})`,'inline-full','subtle'):''}</div>`;
}
function inlineLoad(p,mode,keys){
 if(!keys.length)return '';
 const chosen=chosenLoads.get(`${p.id}:${mode}`);
 const k=keys.includes(chosen)?chosen:keys.includes('salvage')?'salvage':keys[0];
 return `<form class="project-load" data-form="project-load" data-mode="${mode}">
 ${mode==='farm'?`<input type="hidden" name="material" value="${esc(k)}">`:`<div class="field"><label id="project-load-${mode}-label" for="project-load-${mode}">${mode==='processed'?ui("Material procesado"):ui("Recurso")}</label><select id="project-load-${mode}" name="material" data-change="load-material" data-material-picker>${pickerOptions(keys,k)}</select></div>`}
 <div class="project-fields" data-load-fields>${loadFields(k)}</div></form>`;
}
const convertibleMaterials=(p,groups)=>sortedMaterials(groups.processed.filter(k=>materialRecipe(k,p.choices||{})));
function conversionPreview(p,k,batches){
 if(!k)return '';
 try{
  const {output,inputs,recipe}=projectConversion(p,k,batches), recorded=projectRecorded(p);
  const needs=Object.entries(inputs).map(([id,n])=>`<li>${projectQty(id,n)} de ${materialName(id)} <small class="muted">(${esc(countText(id,recorded[id]||0))} anotados)</small></li>`).join('');
  return `<small class="muted">${esc(ui(recipe.name))}${ui(' · Cada tanda produce ')}${projectQty(k,recipe.out)}</small>
 <p><strong>${ui('Añade ')}${projectQty(k,output)} de ${materialName(k)}</strong>${ui(' y descuenta de esta ficha:')}</p><ul>${needs}</ul>`;
 }catch(error){return `<small class="muted">${esc(error.message)}</small>`}
}
function conversionPanel(p,keys){
 if(!keys.length)return '';
 const last=chosenConversion.get(p.id),k=keys.includes(last)?last:keys[0];
 return `<details class="project-refined project-conversion"${openedConversion.has(p.id)?' open':''}>
 <summary>${ui("Registrar una conversión")}</summary>
 <p class="muted">${ui("Si ya refinaste recursos de este proyecto, anota el material obtenido. HEXLOG descontará los recursos que usaste.")}</p>
 <form class="project-load" data-form="project-convert" data-project="${esc(p.id)}">
 <div class="fields"><div class="field"><label id="project-output-label" for="project-output">${ui("Material que obtuviste")}</label><select id="project-output" name="output" data-change="convert-output" data-material-picker>${pickerOptions(keys,k)}</select></div>
 <label class="field"><span>${ui("Tandas")}</span><input name="batches" type="number" min="1" max="100000000" inputmode="numeric" required value="1"></label></div>
 <div class="project-conversion-preview" data-convert-preview aria-live="polite">${conversionPreview(p,k,1)}</div>
 <div class="actions project-actions"><button type="submit" class="primary">${ui("Registrar conversión")}</button></div>
 </form></details>`;
}
function updateConversion(form){
 const p=state.projects.find(x=>x.id===form.dataset.project);
 if(!p||!form.elements.batches.value)return;
 form.querySelector('[data-convert-preview]').innerHTML=conversionPreview(p,form.elements.output.value,Number(form.elements.batches.value));
}
async function saveProjectLoad(p,k,n,{fullContainer=false,navalLimit=false}={}){
 if(!p||p.done)throw Error('Este objetivo ya no admite cargas.');
 if(await commit(next=>{
  const project=next.projects.find(t=>t.id===p.id);
  if(!project||project.done)throw Error('Este objetivo ya no admite cargas.');
  const target=projectData(project),groups=projectMaterials(project,target);
  if(![...groups.gather,...groups.processed].includes(k)&&!navalLimit)throw Error('Ese material no forma parte del objetivo.');
  if(navalLimit){
   const part=navalBill(target.direct,target.stock,project.choices||{}).parts.find(x=>x.id===k);
   if(!part||part.left<n)throw Error('Ya tienes todas las piezas necesarias de este tipo.');
  }
  recordProjectMaterial(project,k,n);
  if(fullContainer&&!project.demo)recordContainer(next,project.war);
 },{undo:true})){
  notice(ui('Añadido: {amount} de {material}.',{amount:countText(k,n),material:mat(k)}));
 }
}
function processedRows(d,done){
 return Object.entries(d.direct).map(([k,n])=>{
  const now=d.stock[k]||0;
  return `<div class="line"><div class="row"><strong>${materialName(k)}</strong><span class="metric">${projectQty(k,n)}${ui(' necesarios')}</span></div><progress aria-label="${esc(mat(k))}${ui(' disponible para montaje')}" value="${Math.min(n,now)}" max="${n}"></progress><small>${ui('Anotado: ')}${projectQty(k,now)} · ${now>=n?ui("Listo"):done?`${projectQty(k,n-now)}${ui(' sin anotar al cierre')}`:`${ui('faltan ')}${projectQty(k,n-now)}`}</small></div>`;
 }).join('');
}
function rawRows(d,keys,p){
 if(!keys.length)return ("<p class=\"muted\">"+ui("No hay recursos brutos pendientes de recoger.")+"</p>");
 return `<table class="table project-table"><thead><tr><th>${ui("Recurso")}</th><th>${p.done?ui("Coste inicial"):ui("Desde cero")}</th><th>${p.done?ui("Sin anotar al cierre"):ui("Faltan")}</th></tr></thead><tbody>${keys.map(k=>{
  const n=d.missing[k]||0;
  return `<tr><th scope="row">${materialName(k)}</th><td>${projectQty(k,d.raw[k]||0)}</td><td><strong>${projectQty(k,n)}</strong>${n&&materials[k]?.capacity?`<small class="project-pack">${esc(cargoText(k,n))}</small>`:''}</td></tr>`;
 }).join('')}</tbody></table>`;
}
function renderFarmProgress(p,d,k,canEdit){
 const now=d.stock[k]||0,total=p.target[k];
 return `<section class="panel project-leading"><div class="kicker">${ui("Farmeo")}</div><div class="row"><h2>${materialName(k)}</h2><span class="metric">${countText(k,now)} / ${countText(k,total)}</span></div>
 <progress aria-label="${esc(mat(k))}" value="${Math.min(now,total)}" max="${total}"></progress>
 <p class="muted">${now>=total?ui("Objetivo alcanzado"):ui('Faltan {amount}',{amount:countText(k,total-now)})}</p>
 ${materials[k].unit==='L'?`<p><small>${ui('Anotado: ')}${esc(liquidText(k,now))}${ui(' · Objetivo: ')}${esc(liquidText(k,total))}${now<total?`${ui(' · Faltan: ')}${esc(liquidText(k,total-now))}`:''}</small></p>`:''}
 ${canEdit?inlineLoad(p,'farm',[k]):''}</section>`;
}
function compactNavalParts(bill,canEdit){
 if(!bill.parts.length)return '';
 return `<section class="panel project-leading naval-parts"><h2>${canEdit?ui("Piezas para el Dry Dock"):ui("Piezas anotadas al cierre")}</h2>${bill.parts.map(x=>`
 <div class="row naval-part-row"><strong>${esc(mat(x.id))}</strong><div class="row"><span class="metric">${fmt(x.have)} / ${fmt(x.needed)}</span>${canEdit?button('+1','ship-part','subtle',`data-k="${x.id}" aria-label="${ui("Añadir 1 ")}${esc(mat(x.id).toLowerCase())}" title="${ui("Anotar una pieza ya lista")}"${x.left?'':' disabled'}`):''}</div></div>`).join('')}
 ${canEdit?("<small>"+ui("Pulsa +1 por cada pieza que ya tengas lista para llevar al Dry Dock.")+"</small>"):''}</section>`;
}
function navalCostRows(bill,done){
 const rows=Object.entries(bill.total).map(([k,n])=>`<tr><th scope="row">${materialName(k)}</th><td>${projectQty(k,n)}</td><td>${projectQty(k,bill.pending[k]||0)}</td></tr>`).join('');
 return `<table class="table project-table"><thead><tr><th>${ui("Material")}</th><th>${ui("Coste total")}</th><th>${done?ui("Para piezas sin anotar"):ui("Para piezas pendientes")}</th></tr></thead><tbody>${rows}</tbody></table>
 <small>${ui('El coste total incluye los materiales de todas las piezas que se fabrican en Naval Works. La última columna descuenta ')}${done?ui("las piezas anotadas al cierre"):ui("las piezas listas")}${ui(', no los materiales que ya anotaste.')}</small>
 ${bill.parts.some(x=>x.external&&x.left)?("<p class=\"muted\">"+ui("Las piezas que marcaste como externas no se incluyen en el coste pendiente de fabricación.")+"</p>"):''}`;
}
function projectName(p){
 const items=Object.keys(p.items), targets=Object.keys(p.target);
 const known=items.length===1?productIconItem(items[0]):!items.length&&targets.length===1?targets[0]:null;
 return inlineItemName(p.name,known);
}
function oversizedProjectNotice(d){
 const oversized=bag=>Object.entries(bag).some(([,n])=>n>PROJECT_MATERIAL_CAP);
 const direct=oversized(d.direct);
 if(!direct&&!oversized(d.raw))return '';
 const advice=direct?'Divide el plan en varios proyectos para poder registrar todos los materiales.':'Puedes dividir el plan o registrar y convertir los recursos por tandas.';
 const label=direct?'materiales directos':'recursos desde cero';
 return `<p class="warn">Algún material del total de ${label} supera el límite de ${fmt(PROJECT_MATERIAL_CAP)} por material anotado en una ficha. ${advice} El cálculo muestra el coste completo.</p>`;
}
function renderProjects(){
 const list=[...state.projects].reverse();
 if(!list.some(p=>p.id===selected))selected=list[0]?.id||'';
 const p=list.find(p=>p.id===selected),d=p?projectData(p):null;
 const choices=list.map(p=>`<button type="button" class="subtle project-tab" data-action="select-project" aria-pressed="${p.id===selected}" data-k="${esc(p.id)}"><strong>${projectName(p)}</strong><small>${esc(t('war.number',{number:p.war}))} · ${esc(factionName(p.faction))}${p.done?ui(" · Terminado"):''}</small></button>`).join('');
 const farm=p&&!Object.keys(p.items).length, groups=p?projectMaterials(p,d):null;
 const canEdit=p&&!p.done;
 const farmKey=farm?groups.gather[0]:null;
 const gather=p&&!farm?sortedMaterials(groups.gather):[];
 const bill=p&&!farm?navalBill(d.direct,d.stock,p.choices||{}):null;
 const isNaval=Boolean(bill?.parts.length);
 const processed=p&&!farm?sortedMaterials(groups.processed.filter(k=>!bill.parts.some(x=>x.id===k))):[];
 const convertible=canEdit&&!farm?convertibleMaterials(p,groups):[];
 const shipPanel=isNaval?compactNavalParts(bill,canEdit):'';
 const farmPanel=farm&&farmKey?renderFarmProgress(p,d,farmKey,canEdit):'';
 const chassisPanel=p&&!farm?projectChassisPanel(p,d):'';
 const routePlan=p&&!farm?renderProjectProduction(d.products,{label:productIconItem,open:openedProduction.has(p.id)}):'';
 const mounts=isNaval?{...d,direct:bill.nonNaval}:d;
 const productionPanel=p&&!farm?`<section class="panel"><div class="kicker">${ui("Receta")}</div><h2>${isNaval?ui("Materiales para fabricar las piezas"):ui("Materiales procesados")}</h2>
 ${isNaval?navalCostRows(bill,p.done):("<p class=\"muted\">"+ui("Estas son las piezas y materiales que necesita el montaje.")+"</p>")}
 ${canEdit?oversizedProjectNotice(d):""}
 ${chassisPanel}
 ${isNaval&&Object.keys(mounts.direct).length?("<h3>"+ui("Otros productos del proyecto")+"</h3>"):''}${processedRows(mounts,p.done)}
 ${canEdit&&processed.length?`<details class="project-refined"${openedRefined.has(p.id)?' open':''}><summary>${ui("Añadir material ya procesado")}</summary><p class="muted">${ui("Añade materiales listos que conseguiste por separado. Si usaste recursos ya anotados, registra una conversión para no contarlos dos veces.")}</p>${inlineLoad(p,'processed',processed)}</details>`:''}${conversionPanel(p,convertible)}</section>
 <section class="panel"><div class="kicker">${ui("Farmeo")}</div><h2>${ui("Recursos brutos y externos")}</h2><p class="muted">${p.done?ui("Estas cantidades no se anotaron antes de cerrar el proyecto. El proyecto ya está terminado."):ui("La columna «Faltan» tiene en cuenta los recursos y materiales que ya anotaste en este proyecto.")}</p>${rawRows(d,gather,p)}${canEdit?inlineLoad(p,'gather',gather):''}</section>`:'';
 const tasks=p?(p.tasks||[]).map((t,i)=>`<label class="check line"><input type="checkbox" data-change="task" data-k="${i}"${t.done?' checked':''}>${esc(t.text)}</label>`).join(''):'';
 const queue=p?state.queue.filter(q=>q.projectId===p.id):[];
 main.innerHTML=head(t('nav.projects'),ui("Organiza tus objetivos de farmeo y de fabricación. Los proyectos se conservan hasta que los elimines."))+
 `<div class="row" style="margin-bottom:.75rem"><div class="actions" style="margin:0">${button(ui("Nuevo objetivo de farmeo"),'new-goal','primary')}${button(ui("Nuevo proyecto de fabricación"),'new-build')}${lastUndo?button(ui("Deshacer último cambio"),'undo','subtle'):''}</div><small class="badge" data-project-quota>${projectQuotaLabel(projectQuota())}</small></div><div class="project-select">${choices}</div>`+
 (!p?`<section class="panel"><h2>${ui("Aún no tienes proyectos")}</h2><p>${ui("Crea un objetivo de farmeo o un proyecto de fabricación para seguir tu progreso.")}</p></section>`:
 `<section class="panel project-title"><div class="row"><div><h2>${projectName(p)}</h2>${Object.keys(p.items).length===1&&productRole(Object.keys(p.items)[0])?`<small>${esc(productRole(Object.keys(p.items)[0]).split(' · ').map(piece=>ui(piece)).join(' · '))}</small>`:''} </div><span class="badge">${p.demo?ui("Demo aislada"):`${esc(t('war.number',{number:p.war}))} · ${esc(factionName(p.faction))}${p.done?ui(" · Terminado"):''}`}</span></div></section><div class="layout project-layout"><div class="stack project-work">${shipPanel}${farmPanel}${routePlan}${productionPanel}</div><div class="stack project-aside"><section class="panel project-tasks"><h2>${ui("Tareas")}</h2>${tasks||("<p class=\"muted\">"+ui("Añade tareas como recoger Heavy Oil o renovar el depósito.")+"</p>")}<form class="actions" data-form="task"><input name="text" maxlength="110" required placeholder="${ui("Nueva tarea")}" aria-label="${ui("Nueva tarea")}"><button>${ui("Añadir")}</button></form></section><section class="panel project-meta"><h2>${ui("Este proyecto")}</h2><small>${p.version?`${ui('Catálogo ')}${esc(p.version)} · `:''}${factionName(p.faction)}${p.demo?ui(" · ejemplo, no es una receta real"):''}</small>
 ${p.done?'<p class="muted project-done">'+(farm?ui("Objetivo terminado."):ui("Marcado como construido."))+'</p>':''}
 <div class="actions project-controls">${!p.done&&!p.demo?(farm?button(ui("Marcar objetivo como terminado"),'finish-farm'):button(ui("Marcar como construido"),'finish','primary')):''}${button(ui("Eliminar proyecto"),'delete-project','danger')}</div>${queue.length?`<details class="project-refined"><summary>${ui('Órdenes ya registradas')} (${queue.length})</summary><p class="muted">${ui("Recoge cada orden cuando tengas el material listo para añadirlo al proyecto.")}</p>${queue.map(q=>`<div class="row line"><span>${materialName(q.material)} × ${fmt(q.amount)}</span>${button(ui("Recoger"),'claim','',`data-k="${esc(q.id)}"`)}</div>`).join('')}</details>`:''}</section></div></div>`);
 mountMaterialPickers(main);
}
function renderDiary(){
 renderExtras('diary',main,state,commit,notice);
 const heading=main.querySelector('.hx-extras h1');
 if(!heading)return;
 const badge=document.createElement('span');
 badge.className='badge diary-loads';
 const total=containerCount(state);
 badge.textContent=`${fmt(total)} ${ui(total===1?'contenedor registrado':'contenedores registrados')} · ABLE${ui(' · Guerra ')}${state.war}`;
 badge.title=ui('Recuento en este navegador de las cargas completas añadidas con el botón +1 de Proyectos para esta guerra.');
 heading.after(badge);
}
const ideaSearchTokens=text=>String(text??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim().split(/\s+/).filter(Boolean);
const ideaStatus={ready:'Listo para construir',processing:'Puedes construir tras procesar',unconfirmed:'Materiales suficientes · acceso por confirmar',missing:'Faltan materiales',unverified:'Coste del vehículo base sin verificar'};
function renderIdeas(){
 const budget=ideaBudget(), stock=Object.entries(budget.materials);
 const cards=suggestIdeas(state.faction,budget,state);
 const words=ideaSearchTokens(budget.query);
 const matched=words.length?cards.filter(({key,product})=>{const label=catalogPickerLabel(key,product); const haystack=ideaSearchTokens([key,product.name,label.title,label.role,label.ammo,product.site].join(' ')).join(' ');return words.every(word=>haystack.includes(word));}):cards;
 const empty=!stock.length?'Añade lo que tienes a mano para ver recetas de tu facción.':budget.showNear?'Ninguna receta usa los materiales indicados.':'No alcanza para una receta completa con la ruta inicial. Activa «Mostrar también opciones con faltantes» para ver alternativas.';
 const rows=stock.map(([k,n])=>`<li><div><strong>${materialName(k)}</strong><small>${countText(k,n)}${materials[k].canister&&n%materials[k].canister===0?` · ${fmt(n/materials[k].canister)} bid.`:''}</small></div><div class="idea-stock-actions">${button('Editar','idea-edit','subtle',`data-k="${esc(k)}" aria-label="Editar ${esc(mat(k))}"`)}${button(ui("Quitar"),'idea-remove','subtle',`data-k="${esc(k)}" aria-label="Quitar ${esc(mat(k))}"`)}</div></li>`).join('');
 const cardHtml=matched.slice(0,budget.visible).map(({key,product,bill,status,missing,missingSites,missingTech})=>{
  const label=catalogPickerLabel(key,product), result=bill.products[0];
  return `<article class="card idea-card"><span class="badge${status==='ready'?'':' muted'}">${esc(ideaStatus[status])}</span><h3>${inlineItemName(label.title,label.canonical)}</h3>
   <p class="muted">${inlineSiteName(result.site)} · ${fmt(result.produced)} ${esc(result.unit||'ud.')}${label.ammo?` · ${esc(label.ammo)}`:''}</p>
   ${status==='unconfirmed'&&bill.steps.some(step=>!step.kind)?'<small>Antes hay que procesar parte de los materiales.</small>':''}
   ${product.baseVehicle?`<small>Incluye el coste del vehículo base cuando está verificado: ${esc(chassisLabel(key))}.</small>`:''}
   ${missing.length?`<details class="idea-missing"><summary>Faltantes (${missing.length})</summary>${bagTable(bill.missing,true)}</details>`:''}
   ${status!=='missing'&&status!=='unverified'&&(missingSites.length||missingTech.length)?`<details class="idea-missing"><summary>Qué falta confirmar</summary><ul>${missingSites.map(site=>`<li>Acceso: ${inlineSiteName(site)}</li>`).join('')}${missingTech.map(tech=>`<li>Investigación: ${esc(tech)}</li>`).join('')}</ul></details>`:''}
   ${button('Abrir cálculo','idea','subtle',`data-k="${esc(key)}" aria-label="Abrir cálculo de ${esc(label.canonical)}"`)}</article>`;
 }).join('');
 main.innerHTML=head('Qué puedo construir','Prueba con los materiales que tienes a mano, sin llevar un inventario.')+
 `<div class="idea-layout"><section class="panel idea-input"><h2>Materiales de prueba</h2><p class="muted">Solo duran en esta sesión de la pestaña. No se leen ni cambian tus depósitos o proyectos.</p>
 <div class="actions">${button('Añadir material','idea-edit','primary')}${stock.length?button(ui("Vaciar lista"),'idea-clear','subtle'):''}</div>${rows?`<ul class="idea-stock">${rows}</ul>`:'<p class="empty">Todavía no has anotado materiales.</p>'}</section>
 <section class="panel idea-results"><h2>Ideas para ${esc(factionName(state.faction))}</h2><p class="muted">Cada idea usa la misma lista por separado y la ruta inicial de su receta. Confirma los edificios y desbloqueos en ${link('Ajustes','settings')}.</p>
 <label class="check line"><input type="checkbox" data-change="idea-near"${budget.showNear?' checked':''}>Mostrar también opciones con faltantes</label>
 <form class="idea-search actions" data-form="idea-search"><label class="sr-only" for="idea-search">Buscar en las ideas</label><input id="idea-search" name="query" type="search" maxlength="80" placeholder="Nombre, tipo o edificio…" value="${esc(budget.query||'')}"><button type="submit">Buscar</button>${budget.query?button('Limpiar búsqueda','idea-search-clear','subtle'):''}</form>
 <p class="muted" aria-live="polite">${matched.length?fmt(matched.length)+' '+(matched.length===1?'opción':'opciones')+' · '+fmt(Math.min(matched.length,budget.visible))+' en pantalla':esc(budget.query&&stock.length?'No hay ideas que coincidan con esa búsqueda y este filtro.':empty)}</p>
 <div class="idea-grid">${cardHtml}</div>${matched.length>budget.visible?button('Ver más opciones','idea-more','subtle'):''}</section></div>`;
}
function ideaMaterialFields(form,key){
 const m=materials[key], units=form.querySelector('[data-idea-units]');
 form.elements.amount.value=ideaBudget().materials[key]??'';
 units.hidden=!m.canister;
 units.querySelector('select').disabled=!m.canister;
 units.querySelector('select').innerHTML=`<option value="native">${ui("Litros")}</option>${m.canister?`<option value="canister">Bidones de ${fmt(m.canister)} L</option>`:''}`;
 form.querySelector('[data-idea-quantity]').textContent=m.unit==='L'?ui("Cantidad"):'Cantidad en unidades';
}
function openIdeaMaterial(key){
 const chosen=Object.hasOwn(materials,key)?key:'salvage';
 const groups=new Map();
 for(const [k,m] of Object.entries(materials)){const label=m.group||'Materiales';if(!groups.has(label))groups.set(label,[]);groups.get(label).push(k);}
 const dlg=dialog(key?'Editar material':'Añadir material','idea-material',`<div class="field"><label id="idea-material-label" for="idea-material">${ui("Material")}</label>
 <select id="idea-material" name="material" data-material-picker data-change="idea-material">${[...groups].map(([label,keys])=>`<optgroup label="${esc(label)}">${pickerOptions(keys,chosen,true)}</optgroup>`).join('')}</select></div>
 <div class="fields"><label class="field"><span data-idea-quantity>${ui("Cantidad")}</span><input name="amount" type="number" min="0" max="100000000" inputmode="numeric" required></label>
 <label class="field" data-idea-units hidden><span>${ui("Unidad")}</span><select name="inputUnit"></select></label></div><small>La cantidad que pongas sustituye a la anterior de ese material. Pon 0 para quitarlo.</small>`,'Guardar cantidad');
 dlg.ideaScope=ideaBudget();
 const form=dlg.querySelector('form');
 ideaMaterialFields(form,chosen);mountMaterialPickers(dlg);
}
function sendIdeaToCalculator(key,replace=false){
 try{
  calc=openIdeaCalculation(calcDrafts,state.faction,key,{replace});other=false;closeDialog();return setRoute('calc');
 }catch(error){notice(error.message);}
}
function renderSettings(){
 const en=uiLanguage()==='en';
 const manual=followsWar?'':`<form data-form="war" class="actions"><input name="war" inputmode="numeric" pattern="[0-9]{1,6}" maxlength="6" required value="${esc(state.war)}" aria-label="${ui("Número de guerra")}"><button>${ui("Guardar guerra")}</button></form>`;
 const follow=`<label class="check line"><input type="checkbox" data-change="follow-war"${followsWar?' checked':''}> ${en?'Follow the current war':'Seguir la guerra actual'}</label><p class="muted" data-war-follow-status role="status">${esc(warStatusLabel())}</p>${manual}`;
 main.innerHTML=head(ui("Ajustes"),ui("Configura tu guerra, tu cuenta y las copias de seguridad."))+`<div class="settings-grid"><section class="panel"><h2>${ui("Guerra activa")}</h2><p><strong>${esc(t('war.number',{number:state.war}))}</strong></p>${follow}<small>${uiLanguage()==='en'?'Projects keep the war they were created in.':'Los proyectos conservan la guerra en la que se crearon.'}</small></section><section class="panel"><h2>${ui("Copia de seguridad")}</h2><p>${ui("La copia JSON incluye proyectos y datos de la libreta, como tu guerra y las chinchetas. No incluye los cálculos, las capas del mapa, los depósitos, sus códigos privados ni el Diario de guerra. Con una cuenta, los depósitos y el Diario de guerra se sincronizan con Drive, salvo los códigos privados.")}</p><div class="actions">${button(ui("Exportar JSON"),'export','primary')}${button(ui("Importar JSON"),'choose-import')}</div><input hidden type="file" accept=".json,application/json" id="import"></section><div id="hx-drive-panel" tabindex="-1">${drivePanel.html()}</div><section class="panel"><h2>${ui("Catálogo")} ${esc(catalogMeta.version)}</h2><p>${esc(ui(catalogMeta.scope))}</p><details><summary>${ui("Fuentes de las recetas")}</summary><ul>${[...new Set([...catalogMeta.sources,...roleSources])].map(s=>`<li><a href="${esc(s)}" target="_blank" rel="noopener">${esc(decodeURIComponent(s.split('/').pop()).replaceAll('_',' '))}</a></li>`).join('')}</ul></details><small>${ui("HEXLOG es un proyecto no oficial sin anuncios. No necesitas una cuenta de HEXLOG.")}</small>${siteArtCredits()}</section></div>`;
}
function renderAccountGate(){
 if(drivePanel.accountStatus().mode==='temporary'){
  const en=uiLanguage()==='en';
  const canPreview=drivePanel.temporaryPreviewAvailable();
  const title=en?'You’re in read-only mode':'Estás en modo solo lectura';
  const detail=canPreview?(en?'You can view your Drive backup without saving it on this device.':'Puedes consultar tu copia de Drive sin guardarla en este dispositivo.'):
   (en?'There is no single Drive backup available to preview.':'No hay una copia única de Drive disponible para consultar.');
  const view=canPreview?'<button type="button" class="primary" data-drive="preview">'+esc(en?'Open temporary view':'Abrir vista temporal')+'</button>':'';
  main.innerHTML='<section class="account-gate" aria-labelledby="account-gate-title"><h1 id="account-gate-title">'+esc(title)+'</h1><p class="muted">'+esc(detail)+'</p>'+view+'</section>';
  return;
 }
 main.innerHTML='<section class="account-gate" aria-labelledby="account-gate-title"><h1 id="account-gate-title">'+esc(t('account.gate.'+route))+'</h1>'+button(t('account.signIn'),'account-gate','primary')+'</section>';
}
function render(){
 shellLanguage();
 drivePanel.paintAccount();
 document.documentElement.dataset.faction=state.faction;
 document.querySelector('#faction').value=state.faction;
 document.querySelector('#mobile-faction').textContent=factionName(state.faction);
 nav.innerHTML=Object.entries(labels).map(([k,icon])=>`<a href="#${k}"${k===route?' aria-current="page"':''}><span class="navicon" aria-hidden="true">${icon}</span>${esc(t('nav.'+k))}</a>`).join('');
 try{
 if(noticeRoutes.has(route))main.innerHTML=renderNotice(route,uiLanguage());else if(accountOnlyRoutes.has(route)&&!drivePanel.connected())renderAccountGate();else if(route==='calc')renderCalc();else if(route==='stock')renderDepots(main,state,commit,notice,stateStore.scope);else if(IDEAS_ENABLED&&route==='ideas')renderIdeas();else if(route==='settings')renderSettings();else if(route==='diary')renderDiary();else if(route==='map')renderExtras(route,main,state,commit,notice);else renderProjects();
 main.lang=uiLanguage();
 }catch(e){main.innerHTML=head(ui("No se pudo abrir esta vista"),e.message)+("<p>"+ui("Abre Ajustes para exportar una copia de tus datos.")+"</p>");console.error(e)}
 if(loadError){notice(loadError);loadError=''}
}
function dialog(title,form,content,submit=ui("Guardar")){
 document.querySelector('dialog')?.remove();const d=document.createElement('dialog');
 d.innerHTML=`<form data-form="${form}"><h2>${esc(title)}</h2><div class="stack">${content}</div><div class="actions">${button(ui("Cancelar"),'close-dialog','subtle')}<button class="primary" type="submit">${esc(submit)}</button></div></form>`;
 const projectCreation=['goal','build','save-operation'].includes(form);
 if(projectCreation)d.projectContext=captureProjectContext(state,form==='save-operation'?operationProjectFields(calc):null);
 if(projectCreation||form==='import'){
  const error=document.createElement('p');
  error.className='warn';error.dataset.creationError='';error.hidden=true;error.setAttribute('role','alert');
  d.querySelector('.actions').before(error);
 }
 document.body.append(d);d.showModal();return d;
}
function downloadLocalBackup(text,name,type='application/json'){
 const u=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');
 a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
}
function closeDialog(){const d=document.querySelector('dialog');if(d){d.close();d.remove()}if(remoteRenderPending)setTimeout(renderRemoteWhenIdle,0);}
function confirmProject(p,title,form,content,submit){
 const dlg=dialog(title,form,content,submit);
 dlg.projectId=p.id;
 dlg.priorProject=JSON.stringify(p);
 return dlg;
}
function checkedProject(state,dlg){
 const p=state.projects.find(x=>x.id===dlg.projectId);
 if(!p)throw Error('El proyecto ya no existe.');
 if(JSON.stringify(p)!==dlg.priorProject)throw Error('Este proyecto cambió en otra pestaña. Abre otra vez la confirmación.');
 return p;
}
const current=()=>state.projects.find(p=>p.id===selected);
document.querySelector('#faction').onchange=e=>{
 const faction=e.target.value;other=false;calc=calcDrafts.forFaction(faction);commit(n=>{switchProfile(n,faction,n.war);n.factionChosen=true});
};
nav.addEventListener('click',()=>drawer(false));
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-action]');if(!b||b.disabled)return;
 const {action:a,k}=b.dataset,p=current();
 if(a==='set-language'){
  if(!['es','en'].includes(k)||k===uiLanguage())return;
  document.documentElement.lang=k;
  writeLanguage(k);
  render();return;
 }
 if(a==='close-dialog')return closeDialog();
 if(a==='project-limit-login'||a==='account-gate'){closeDialog();return drivePanel.action('begin');}
 if(a==='undo')return undo();
 if(a==='calc-browse'&&route==='calc'){
  other=!other;calc=calcDrafts.forFaction(viewFaction());render();
  main.querySelector('[data-action="calc-browse"]')?.focus?.();return;
 }
 if(a==='calc-reset'){calc=calcDrafts.reset(viewFaction());render();return}
 if(a==='calc-add')return openCalcAdd();
 if(a==='calc-tab'){calc.tab=k==='direct'?'direct':'raw';render();return}
 if(a==='remove-item'){calc.lines=calc.lines.filter(line=>line.id!==k);calc.expanded.delete(k);if(!calc.lines.length)calc=calcDrafts.reset(viewFaction());render();return}
 if(a==='idea-edit')return openIdeaMaterial(k);
 if(a==='idea-remove'){setIdeaMaterial(ideaBudget(),k,0);render();main.querySelector('[data-action="idea-edit"]')?.focus();return;}
 if(a==='idea-clear'){ideaBudget().materials=Object.create(null);ideaBudget().visible=12;render();main.querySelector('[data-action="idea-edit"]')?.focus();return;}
 if(a==='idea-search-clear'){ideaBudget().query='';ideaBudget().visible=12;render();main.querySelector('#idea-search')?.focus();return;}
 if(a==='idea-more'){const previous=ideaBudget().visible;ideaBudget().visible+=12;render();main.querySelectorAll('.idea-card [data-action="idea"]')[previous]?.focus();return;}
 if(a==='idea'){
  const draft=calcDrafts.forFaction(state.faction);
  if(!draft.lines.length)return sendIdeaToCalculator(k);
  const dlg=dialog('Abrir en la calculadora','idea-calculation',`<p>Tu calculadora ya tiene una operación. Puedes añadir ${esc(catalogPickerLabel(k,products[k]).canonical)} a la lista sin perder nada.</p>${button('Sustituir toda la operación…','idea-replace','subtle')}`,'Añadir a mi operación');
  dlg.ideaChoice={key:k,faction:state.faction,draft};
  return;
 }
 if(a==='idea-replace'){
  const prev=b.closest('dialog')?.ideaChoice;if(!prev)return;
  const dlg=dialog('Sustituir toda la operación','idea-replace-confirm','<p>Se quitarán los ítems y las rutas de la operación actual. Tus proyectos guardados no cambian.</p>','Sustituir operación');
  dlg.ideaChoice=prev;return;
 }
 if(a==='save-project'){
  if(other||!calc.lines.length||!checkProjectSpace())return;
  const n=calc.lines.length, first=products[calc.lines[0].productId].name;
  return dialog(ui("Guardar como proyecto"),'save-operation',`<label class="field"><span>${ui("Nombre")}</span><input name="title" maxlength="160" required value="${esc(n===1?first:ui('Operación · {item} y {count} más',{item:first,count:n-1}))}"></label><small>${ui("La lista y sus rutas se guardan en una ficha independiente.")}</small>`,ui("Guardar proyecto"));
 }
 if(a==='new-goal'){
  if(!checkProjectSpace())return;
  const dlg=dialog(ui("Nuevo objetivo de farmeo"),'goal',`<label class="field"><span>${ui("Nombre")}</span><input name="title" required maxlength="90" value="${ui("Objetivo de farmeo")}"></label><div class="field"><label id="goal-material-label" for="goal-material">${ui("Material")}</label><select id="goal-material" name="material" data-change="goal-material" data-material-picker>${farmOptions()}</select></div><div class="fields"><label class="field"><span>${ui("Cantidad objetivo")}</span><input name="amount" type="number" min="1" max="100000000" value="12000" required></label><label class="field" data-goal-units hidden><span>${ui("Unidad")}</span><select name="inputUnit" aria-label="${ui("Unidad")}"><option value="native">${ui("Litros")}</option></select></label></div>`,ui("Crear objetivo"));
  mountMaterialPickers(dlg);
  return;
 }
 if(a==='new-build'){
  if(!checkProjectSpace())return;
  const groups=buildPickerGroups(),first=groups[0]?.entries[0]?.key;
  const dlg=dialog(ui("Nuevo proyecto de fabricación"),'build',`<div data-vehicle-picker></div><div class="stack" data-build-hint>${buildHint(first)}</div><label class="field"><span>${ui("Cantidad")}</span><input name="amount" type="number" min="1" max="999" required value="1"></label><small>${ui("Usa las recetas iniciales. Para elegir una ruta distinta, guarda tu proyecto desde Calculadora.")}</small>`,ui("Crear proyecto"));
  mountVehiclePicker(dlg.querySelector('[data-vehicle-picker]'),groups,{defaultKey:first,onChange:key=>{dlg.querySelector('[data-build-hint]').innerHTML=buildHint(key)}});
  return;
 }
 if(a==='select-project'){selected=k;render();return}
 if(a==='ship-part'&&p){
  try{
   await saveProjectLoad(p,k,1,{navalLimit:true});
  }catch(error){notice(error.message)}return;
 }
 if(a==='inline-full'&&p){
  try{const form=b.closest('form'), material=form.elements.material.value, n=materials[material]?.capacity;
  if(!n)throw Error('Este material no tiene carga completa definida.');
  chosenLoads.set(`${p.id}:${form.dataset.mode}`,material);await saveProjectLoad(p,material,n,{fullContainer:materials[material].carrier?.startsWith('Contenedor de ')===true});
  }catch(error){notice(error.message)}return;
 }
 if(a==='delete-project'&&p)return confirmProject(p,ui('Eliminar «{name}»',{name:p.name}),'delete',`<p>${ui("Se eliminarán el proyecto, sus tareas y los materiales anotados. Los registros del Diario de guerra no cambiarán.")}</p>`,ui("Eliminar"));
 if(a==='claim'&&p){
  if(await commit(next=>{const q=next.queue.find(q=>q.id===k&&q.projectId===p.id);if(!q)throw Error('Orden no encontrada.');const found=next.projects.find(project=>project.id===p.id);recordProjectMaterial(found,q.material,q.amount);next.queue=next.queue.filter(v=>v.id!==k)},{undo:true}))notice('Producción recogida en la fac.');return;
 }
 if(a==='finish-farm'&&p&&!p.done&&!p.demo&&!Object.keys(p.items).length)return confirmProject(p,ui("Terminar objetivo de farmeo"),'finish-farm',("<p>"+ui("El objetivo y lo anotado se quedan en la lista, pero deja de contar como activo. Terminarlo no añade una fabricación al diario.")+"</p>"),ui("Marcar como terminado"));
 if(a==='finish'&&p&&!p.done)return confirmProject(p,ui("Marcar como construido"),'finish','<p>'+(drivePanel.connected()?ui("Se anotará la fabricación en el diario de guerra. "):ui("Sin una cuenta, la ficha se cierra sin anotar la fabricación en el diario. "))+ui('Los materiales quedan en la ficha.')+'</p>',ui("Confirmar"));
 if(a==='export'){
  try{
   const fresh=stateStore.read().state;
   delete fresh._hexlogDrivePause;
   delete fresh.depots;delete fresh.depotPiles;delete fresh.diary;
   downloadLocalBackup(JSON.stringify(fresh,null,2),`hexlog-guerra-${fresh.war}.json`);
  }catch{
   let raw;
   try{raw=stateStore.raw();}catch{notice('HEXLOG no pudo acceder a los datos del navegador. No se descargó ningún archivo.');return;}
   if(raw===null){notice('No hay datos locales que recuperar.');return;}
   const recover=dialog(ui('Descargar datos para recuperar'),'recovery',`<p>${ui('HEXLOG no pudo leer el guardado original. En vez de descargar una copia vacía, puedes conservar los datos tal como están. No se modificará nada.')}</p><p>${ui('Este archivo conserva los datos originales. Es posible que HEXLOG no pueda importarlo. Guárdalo en privado.')}</p>`,ui('Descargar archivo de recuperación'));
   recover.rawRecovery=raw;
  }
  return;
 }
 if(a==='choose-import')document.querySelector('#import').click();
});
document.addEventListener('toggle',e=>{
 if(e.target.matches?.('details[data-calc-detail]')&&e.target.isConnected){
  const k=e.target.dataset.calcDetail;
  if(e.target.open)calc.expanded.add(k);else calc.expanded.delete(k);
  return;
 }

 if(e.target.matches?.('details.project-production')&&e.target.isConnected&&current()){
  if(e.target.open)openedProduction.add(current().id);else openedProduction.delete(current().id);
  return;
 }
 if(e.target.matches?.('details.project-conversion')&&e.target.isConnected&&current()){
  if(e.target.open)openedConversion.add(current().id);else openedConversion.delete(current().id);
  return;
 }
 if(!e.target.matches?.('details.project-refined')||!e.target.isConnected||!current())return;
 if(e.target.open)openedRefined.add(current().id);else openedRefined.delete(current().id);
},true);
document.addEventListener('input',e=>{
 const form=e.target.form;
 if(form?.dataset.form==='project-convert'&&e.target.name==='batches')updateConversion(form);
});
document.addEventListener('change',async e=>{
 const el=e.target,{change:c,k}=el.dataset;
 if(el.id==='import'&&el.files?.[0]){
  try{const target=stateStore;const file=el.files[0];if(file.size>5*1024*1024)throw Error('La copia supera 5 MB.');const imported=validate(JSON.parse(await file.text()));guardWorkspace(target);const expectedRaw=target.raw();const where=target===guestStore?'la libreta de invitado':'la libreta local de esta cuenta';const d=dialog(ui('Importar copia'),'import',`<p>${ui('Se sustituirán los datos de {where}.',{where:ui(where)})} ${ui(target===guestStore?'Los cambios solo se guardarán en este navegador. ':'La sincronización con Google Drive se pausará. ')}${ui('Los depósitos y el Diario de guerra no cambiarán. Si quieres conservar tus proyectos y ajustes actuales, cancela y exporta una copia primero.')}</p>`,ui('Importar solo aquí'));d.imported=imported;d.expectedImportRaw=expectedRaw;d.importWorkspace=target;}
  catch(error){notice(error instanceof SyntaxError?'No se pudo leer el archivo. Elige un JSON exportado desde HEXLOG.':error.message||'No se pudo leer la copia.')}finally{el.value=''}return;
 }
 if(c==='idea-material'){ideaMaterialFields(el.form,el.value);return;}
 if(c==='idea-near'){ideaBudget().showNear=el.checked;ideaBudget().visible=12;render();main.querySelector('[data-change="idea-near"]')?.focus();return;}
 if(c==='project-chassis'){
  const include=el.value==='include';
  return commit(next=>{
   const project=next.projects.find(p=>p.id===k);
   if(!project||project.done)throw Error('Este proyecto ya no admite cambios.');
   project.includeChassis=include;
  },{undo:true});
 }
 if(c==='convert-output'){updateConversion(el.form);return;}
 if(c==='load-material'&&current()){
  const form=el.closest('form');
  chosenLoads.set(`${current().id}:${form.dataset.mode}`,el.value);
  form.querySelector('[data-load-fields]').innerHTML=loadFields(el.value);
  return;
 }
 if(c==='goal-material'){
  const units=el.form.querySelector('[data-goal-units]'),canister=materials[el.value]?.canister;
  units.hidden=!canister;
  units.querySelector('select').innerHTML=`<option value="native">${ui("Litros")}</option>${canister?`<option value="canister">Bidones de ${fmt(canister)} L</option>`:''}`;
  return;
 }
 if(c==='follow-war')return chooseWarFollow(Boolean(el.checked));
 if(c==='itemqty'){const line=calc.lines.find(row=>row.id===k);if(!line)return;try{line.quantity=operationQuantity(el.value);render()}catch(error){notice(error.message);el.value=line.quantity}return}
 if(c==='recipe'){if(el.value)calc.choices[k]=el.value;else delete calc.choices[k];render();return}
 if(c==='production-route'){const line=calc.lines.find(row=>row.id===k);if(!line)return;try{changeOperationRoute(calc,line,el.value);render()}catch(error){notice(error.message);el.value=line.routeId}return}
 if(c==='task'&&current()){
  const project=current(),index=Number(k),before=project.tasks?.[index],checked=el.checked;
  return commit(next=>{
   const task=next.projects.find(p=>p.id===project.id)?.tasks?.[index];
   if(!task||!before||task.text!==before.text||task.done!==before.done)throw Error('Esta tarea cambió en otra pestaña.');
   task.done=checked;
  },{undo:true});
 }
});
document.addEventListener('submit',async e=>{
 const form=e.target,a=form.dataset.form;if(!a)return;e.preventDefault();
 const f=new FormData(form),p=current();
 try{
  if(a==='idea-search'){
   ideaBudget().query=String(f.get('query')??'').trim().slice(0,80);ideaBudget().visible=12;render();main.querySelector('#idea-search')?.focus();return;
  }
  if(a==='idea-material'){
   if(form.closest('dialog')?.ideaScope!==ideaBudget())throw Error('Cambió la guerra o la facción. Vuelve a abrir la lista.');
   setIdeaMaterial(ideaBudget(),String(f.get('material')),f.get('amount'),f.get('inputUnit')||'native');
   closeDialog();render();main.querySelector('[data-action="idea-edit"]')?.focus();return;
  }
  if(a==='idea-calculation'||a==='idea-replace-confirm'){
   const choice=form.closest('dialog')?.ideaChoice;
   if(!choice||choice.faction!==state.faction||choice.draft!==calcDrafts.forFaction(state.faction))throw Error('La calculadora cambió. Vuelve a abrir la receta.');
   return sendIdeaToCalculator(choice.key,a==='idea-replace-confirm');
  }
  if(a==='add-item'){
   const k=String(f.get('product')),pack=Number(f.get('pack')||1),p=products[k];
   if(!k||form.closest('dialog')?.calcPicker?.value!==k)throw Error('Selecciona un ítem de la lista.');
   if(!Object.hasOwn(products,k)||!allowed(p,viewFaction()))throw Error('Ese ítem no está disponible en el catálogo que estás consultando.');
   if(pack!==1&&!batchPacks(k).some(x=>x.size===pack))throw Error('Formato no disponible.');
   const amount=operationQuantity(f.get('amount'),pack);
   addOperationLine(calc,k,amount,f.get('production')||undefined);
   closeDialog();render();return;
  }
  if(a==='save-operation'){
   const dlg=form.closest('dialog'), fields=dlg.projectContext?.fields;
   const name=String(f.get('title')||'').trim();
   if(!name||!fields?.productionLines.length)throw Error('Escribe un nombre y añade al menos un ítem.');
   return addProject(makeProject(name,fields),dlg);
  }
  if(a==='goal'){
   const k=f.get('material'),title=f.get('title').trim();
   if(!title||!isFarmMaterial(k))throw Error('Elige un material de farmeo y escribe un nombre.');
   const amount=toQuantity(k,num(f.get('amount')),f.get('inputUnit')||'native');
   return addProject(makeProject(title,{target:{[k]:amount}}),form.closest('dialog'));
  }
  if(a==='build'){
   const key=String(f.get('product')),n=num(f.get('amount'));
   if(n>999)throw Error('Puedes fabricar hasta 999 unidades a la vez.');
   const dlg=form.closest('dialog');
   if(!Object.hasOwn(products,key)||!allowed(products[key],dlg.projectContext?.faction))throw Error('El vehículo no está en el catálogo de tu facción.');
   const title=catalogPickerLabel(key,products[key]).canonical;
   const includeChassis=Boolean(products[key].baseVehicle&&f.get('chassis-mode')!=='reference');
   return addProject(makeProject(n===1?title:`${n} × ${title}`,{items:{[key]:n},includeChassis}),dlg);
  }
  if(a==='project-convert'){
   const projectId=form.dataset.project,k=String(f.get('output')),batches=num(f.get('batches'));
   const submit=form.querySelector('button[type="submit"]');
   if(submit.disabled)return;
   submit.disabled=true;
   chosenConversion.set(projectId,k);
   let converted;
   try{
    if(await commit(next=>{
     const project=next.projects.find(x=>x.id===projectId);
     if(!project||project.done)throw Error('Este proyecto ya no admite conversiones.');
     const data=projectData(project);
     if(!Object.keys(project.items).length||!convertibleMaterials(project,projectMaterials(project,data)).includes(k))
      throw Error('Ese material no se puede convertir en este proyecto.');
     converted=convertProjectMaterial(project,k,batches);
    },{undo:true}))notice(`Conversión guardada: ${countText(k,converted.output)} de ${mat(k)}.`);
   }finally{submit.disabled=false;}
   return;
  }
  if(a==='project-load'&&p){
   const k=f.get('material');
   chosenLoads.set(`${p.id}:${form.dataset.mode}`,k);
   await saveProjectLoad(p,k,toQuantity(k,num(f.get('amount')),f.get('inputUnit')||'native'));
   return;
  }
  if(a==='task'&&p){
   const t=f.get('text').trim();if(!t)throw Error('Escribe una tarea.');
   return commit(n=>{const project=n.projects.find(x=>x.id===p.id);if(!project)throw Error('El proyecto ya no existe.');(project.tasks??=[]).push({text:t,done:false});},{undo:true});
  }
  if(a==='delete'){
   const dlg=form.closest('dialog');
   if(await commit(n=>{const project=checkedProject(n,dlg);n.queue=n.queue.filter(q=>q.projectId!==project.id);n.projects=n.projects.filter(o=>o.id!==project.id)},{undo:true}))closeDialog();
   return;
  }
  if(a==='finish-farm'){
   const dlg=form.closest('dialog');
   if(await commit(n=>{
    const project=checkedProject(n,dlg);
    if(project.done||project.demo||Object.keys(project.items).length)throw Error('Este objetivo ya no se puede terminar.');
    project.done=true;
   },{undo:true})){closeDialog();notice('Objetivo terminado. Ya no ocupa una plaza activa.');}
   return;
  }
  if(a==='finish'){
   const dlg=form.closest('dialog');
   if(await commit(n=>{
    const project=checkedProject(n,dlg);
    if(!project||project.done)throw Error('Ya se registró este proyecto.');
    if(n.queue.some(q=>q.projectId===project.id))throw Error('Para terminar este proyecto, recoge antes las órdenes pendientes en «Este proyecto».');
    project.done=true;
    const produced=new Map();
    for(const {id:k,produced:quantity} of projectData(project).products)produced.set(k,(produced.get(k)||0)+quantity);
    if(stateStore!==guestStore)for(const [k,quantity] of produced)n.diary.push({id:id(),war:project.war,name:catalogPickerLabel(k,products[k]).canonical,quantity,type:'built',notes:'Desde Proyectos',at:new Date().toISOString()});
   },{undo:true})){closeDialog();notice(stateStore===guestStore?'Proyecto marcado como construido.':'Construcción guardada en el diario.')}return;
  }
  if(a==='war'){
   if(followsWar)return;
   const war=String(f.get('war')??'').trim();
   if(!/^[1-9][0-9]{0,5}$/.test(war))throw Error(ui('Introduce un número de guerra válido.'));
   return commit(n=>{switchProfile(n,n.faction,war)},{skipSync:true});
  }
  if(a==='recovery'){
   const raw=form.closest('dialog').rawRecovery;
   if(typeof raw!=='string')throw Error('No hay datos locales que recuperar.');
   downloadLocalBackup(raw,'hexlog-recuperacion.txt','text/plain');
   closeDialog();return;
  }
  if(a==='import'){
   const dlg=form.closest('dialog'),submit=dlg.querySelector('button[type="submit"]'), output=dlg.querySelector('[data-creation-error]');
   if(submit.disabled)return;
   submit.disabled=true;
   try{
    if(dlg.importWorkspace)guardWorkspace(dlg.importWorkspace);
    if(stateStore!==guestStore)drivePanel.pause();
    const isAccount=stateStore!==guestStore;
    if(await commit(n=>{
     const { _hexlogDrivePause:ignored, diary:diaryIgnored, depots:depotsIgnored, depotPiles:pilesIgnored, ...data }=dlg.imported;
     Object.assign(n,data);
     if(isAccount)n._hexlogDrivePause=id();
    },{
     skipSync:true,
     allowUnreadable:true,expectedRaw:dlg.expectedImportRaw,
     onError:message=>{output.hidden=false;output.textContent=ui(message)}
    })){
     other=false;calc=calcDrafts.forFaction(state.faction);closeDialog();render();notice(stateStore===guestStore?'Copia importada.':'Copia importada solo aquí; la sincronización está pausada.');
    }
   }finally{submit.disabled=false;}
   return;
  }
 }catch(error){notice(error.message||'No se pudo guardar.')}
});
route=routeFromLocation();
render();
drivePanel.restoreTab();
refreshFollowingWar();
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js?v=0.3.0').catch(e=>console.warn('Modo sin conexión no disponible',e));
