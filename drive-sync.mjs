import {ui} from './i18n.mjs?v=0.1.83';
import {initial,validate} from './state.mjs?v=0.1.69';

export const DRIVE_SCOPE='https://www.googleapis.com/auth/drive.appdata';
export const DRIVE_LIMIT=5_000_000;
const own=(o,k)=>Object.hasOwn(o,k);
const select=(o,keys)=>Object.fromEntries(keys.filter(k=>o&&own(o,k)).map(k=>[k,o[k]]));
const fields=['projects','depots','depotPiles','diary','queue'];
const projectFields=['id','name','war','faction','items','choices','target','materials','tasks','done','version','productionLines','productChoices','includeChassis','reserved','demo','kind'];
const rows=(v,ks)=>Array.isArray(v)?v.map(r=>select(r,ks)):[];
const base='https://www.googleapis.com/drive/v3/files';
const upload='https://www.googleapis.com/upload/drive/v3/files';
const appName='HEXLOG-progress.json';
const kind='hexlog-sync-v1';
export const byteLength=text=>new TextEncoder().encode(text).length;

export function projectForDrive(state){
 const projects=rows(state.projects,projectFields).map(p=>({...p,tasks:rows(p.tasks,['text','done']),
  ...Object.fromEntries(['choices','productChoices'].filter(k=>own(p,k)).map(k=>[k,Object.fromEntries(Object.entries(p[k]??{}).filter(([key,v])=>/^[\w.:-]{1,160}$/.test(key)&&typeof v==='string'&&/^[\w.:-]{1,160}$/.test(v)))])),
  ...(p.productionLines?{productionLines:rows(p.productionLines,['id','productId','quantity','routeId'])}:{})}));
 const ids=new Set(projects.map(p=>p.id));
 return {
  projects,
  depots:rows(state.depots,['id','war','faction','location','stockpile','visibility','item','quantity','unit','category','depotType']),
  depotPiles:rows(state.depotPiles,['war','faction','location','stockpile','visibility','depotType']),
  diary:rows(state.diary,['id','world','war','name','quantity','type','notes','at']),
  queue:rows(state.queue,['id','projectId','material','amount','startedAt','readyAt','finishAt','ready','due','createdAt','end','site','recipe','recipeId','input','inputs','quantity','batches','timestamp','started','ends','endsAt']).filter(q=>ids.has(q.projectId)),
 };
}
export function normalizedDriveData(payload){
 if(!payload||typeof payload!=='object'||fields.some(k=>!Array.isArray(payload[k])))throw Error(ui("Esta copia de Drive no tiene el formato esperado."));
 return projectForDrive(validate({...initial(),...select(payload,fields)}));
}
export function applyDriveData(local,payload){return Object.assign(local,normalizedDriveData(payload));}
function stable(value){
 if(Array.isArray(value))return value.map(stable);
 if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,stable(value[k])]));
 return value;
}
export const driveFingerprint=data=>JSON.stringify(stable(data));
export const driveSnapshotSize=data=>byteLength(JSON.stringify({version:1,data}));
export const driveSummary=data=>({projects:data.projects.length,depots:data.depotPiles.length,items:data.depots.length,diary:data.diary.length,bytes:driveSnapshotSize(data)});
export const driveHasData=data=>fields.some(key=>data[key].length);
export const driveReady=clientId=>/^[\w-]+\.apps\.googleusercontent\.com$/.test(clientId);
export function driveStatus(local,cloud,baseline){
 const l=driveFingerprint(local);
 if(!cloud.length)return baseline?'cloud-deleted':driveHasData(local)?'first-upload':'empty';
 if(cloud.length>1)return 'conflict';
 const r=driveFingerprint(cloud[0].data);
 if(l===r)return 'synced';
 if(baseline?.id===cloud[0].id)return 'upload';
 if(baseline)return baseline.fingerprint===l?'download':'review';
 return !driveHasData(local)?'download':'review';
}
// These references are copied forward so a recovered branch cannot become an active head again.
export const driveArchives=file=>Object.entries(file?.appProperties??{})
 .filter(([k,v])=>/^retired(?:[0-9]|1[0-7])$/.test(k)&&typeof v==='string'&&v).map(([,v])=>v);
export function driveHeads(files){
 const parents=new Set(files.flatMap(x=>[x.appProperties?.parent,...driveArchives(x)]).filter(Boolean));
 return files.filter(x=>!parents.has(x.id));
}
export function driveOldCopies(files,head){
 const index=new Map(files.map(f=>[f.id,f])),chain=[],seen=new Set();
 let node=head;
 while(node&&!seen.has(node.id)){
  seen.add(node.id);
  chain.push(node);
  node=index.get(node.appProperties?.parent);
 }
 const protectedCopies=new Set(files.flatMap(driveArchives));
 return chain.slice(2).reverse().filter(f=>!protectedCopies.has(f.id));
}
let gisScript;
export function loadGoogleDrive(){
 if(globalThis.google?.accounts?.oauth2)return Promise.resolve(globalThis.google.accounts.oauth2);
 return gisScript??=new Promise((resolve,reject)=>{
  const script=document.createElement('script');
  script.src='https://accounts.google.com/gsi/client';
  script.async=true;
  const fail=()=>{clearTimeout(timer);script.remove();gisScript=null;reject(Error(ui("No se pudo cargar Google. Puedes seguir usando HEXLOG en local.")));};
  const timer=setTimeout(fail,15000);
  script.onerror=fail;
  script.onload=()=>{clearTimeout(timer);const oauth=globalThis.google?.accounts?.oauth2;if(oauth)resolve(oauth);else fail();};
  document.head.append(script);
 });
}
export function authorizeDrive(oauth,clientId){
 if(!driveReady(clientId))return Promise.reject(Error(ui("Google Drive todavía no está activado en este sitio.")));
 return new Promise((resolve,reject)=>{
  const client=oauth.initTokenClient({client_id:clientId,scope:DRIVE_SCOPE,include_granted_scopes:false,
   callback:response=>{
    if(response?.error||!response?.access_token||!response?.scope?.split(/\s+/).includes(DRIVE_SCOPE)){
     reject(Error(ui("Google no concedió acceso a la carpeta de HEXLOG. No se envió ningún dato.")));return;
    }
    const lifetime=Number(response.expires_in);
    if(!(lifetime>0)){reject(Error(ui("Google no devolvió una autorización temporal válida.")));return;}
    resolve({token:response.access_token,expires:Date.now()+lifetime*1000});
   },
   error_callback:()=>reject(Error(ui("No se completó la autorización de Google. No se envió ningún dato.")))});
  client.requestAccessToken({prompt:'select_account'});
 });
}
export function driveAvatar(user){
 const email=typeof user?.emailAddress==='string'&&user.emailAddress.length<=320&&/^[^\s@]+@[^\s@]+$/u.test(user.emailAddress)?user.emailAddress:'';
 const name=typeof user?.displayName==='string'?user.displayName.slice(0,200):'';
 const words=(name||email.split('@')[0]).match(/\p{L}[\p{L}\p{M}]*/gu)??[];
 const initials=words.slice(0,2).map(word=>Array.from(word)[0].toLocaleUpperCase('es')).join('');
 let photo='';
 if(typeof user?.photoLink==='string'&&user.photoLink.length<=2048){
  try{
   const url=new URL(user.photoLink);
   if(url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&/(^|\.)(googleusercontent\.com|ggpht\.com)$/i.test(url.hostname))photo=url.href;
  }catch{/* Keep the initials or generic icon. */}
 }
 return {email,initials,photo};
}
export function driveClient(session,{fetcher=globalThis.fetch,now=()=>Date.now(),signal}={}){
 async function request(url,options={}){
  if(signal?.aborted||!session?.token||now()>=session.expires-5000)throw Object.assign(Error(ui("La conexión con Google caducó. Los cambios siguen en este navegador.")),{code:'expired'});
  let result;
  try{
   const requestSignal=globalThis.AbortSignal?.any&&globalThis.AbortSignal?.timeout?AbortSignal.any([...(signal?[signal]:[]),AbortSignal.timeout(12000)]):signal;
   result=await fetcher(url,{...options,signal:requestSignal,redirect:'error',cache:'no-store',credentials:'omit',
    headers:{...options.headers,Authorization:'Bearer '+session.token}});
  }catch{throw Object.assign(Error(ui("No se pudo conectar con Drive. Los cambios siguen en este navegador.")),{code:'network'});}
  if(result.ok)return result;
  const reason=await result.json().then(x=>x.error?.errors?.[0]?.reason,()=>null);
  if(result.status===401)throw Object.assign(Error(ui("La conexión con Google caducó. Vuelve a conectar.")),{code:'expired'});
  if(reason==='storageQuotaExceeded')throw Object.assign(Error(ui("Tu Drive está lleno. Guardado en este navegador; no se ha sincronizado.")),{code:'full'});
  if(result.status>=500||result.status===429||['userRateLimitExceeded','rateLimitExceeded'].includes(reason))throw Object.assign(Error(ui("Google ha limitado temporalmente la sincronización. Prueba más tarde.")),{code:'network'});
  throw Object.assign(Error(ui("Drive no pudo completar la operación. Tus datos locales no cambian.")),{code:'drive',status:result.status});
 }
 async function list(){
  const files=[];
  let pageToken;
  do{
   const q=new URLSearchParams({spaces:'appDataFolder',q:"trashed = false and appProperties has { key='kind' and value='"+kind+"' }",fields:'nextPageToken,files(id,size,quotaBytesUsed,createdTime,appProperties)',pageSize:'100'});
   if(pageToken)q.set('pageToken',pageToken);
   const payload=await (await request(base+'?'+q)).json();
   if(!Array.isArray(payload.files))throw Error(ui("Drive no devolvió una lista válida."));
   files.push(...payload.files);
   pageToken=payload.nextPageToken;
   if(files.length>100||(!payload.files.length&&pageToken))throw Error(ui("Hay demasiadas versiones en Drive. No se ha modificado la copia."));
  }while(pageToken);
  return files;
 }
 async function read(file){
  if(Number(file.size)>DRIVE_LIMIT)throw Error(ui("La copia de Drive supera los 5 MB."));
  const raw=await (await request(base+'/'+encodeURIComponent(file.id)+'?alt=media')).text();
  if(byteLength(raw)>DRIVE_LIMIT)throw Error(ui("La copia de Drive supera los 5 MB."));
  const decoded=JSON.parse(raw);
  if(decoded.version!==1)throw Error(ui("La copia de Drive pertenece a una versión diferente de HEXLOG."));
  return {...file,data:normalizedDriveData(decoded.data)};
 }
 async function remove(file){try{await request(base+'/'+encodeURIComponent(file.id),{method:'DELETE'});}catch(e){if(e.status!==404)throw e;}}
 async function append(data,parent,{recoverHeads}={}){
  data=normalizedDriveData(data);
  const payload=JSON.stringify({version:1,data});
  const bytes=byteLength(payload);
  const before=await list(), heads=driveHeads(before);
  const actual=heads.map(f=>f.id).sort(), expected=recoverHeads?[...recoverHeads].sort():parent?[parent]:[];
  if((before.length&&!heads.length)||JSON.stringify(actual)!==JSON.stringify(expected)||
     (recoverHeads&&(!parent||!expected.includes(parent)||!expected.length)))throw Object.assign(Error(ui("Drive ha cambiado desde la última comprobación. No se ha sobrescrito nada.")),{code:'conflict'});
  const used=before.reduce((n,f)=>n+Math.max(Number(f.size)||0,Number(f.quotaBytesUsed)||0),0);
  if(used+bytes>DRIVE_LIMIT)throw Object.assign(Error(ui("La copia nueva más las anteriores supera el límite de 5 MB de HEXLOG. Tus datos siguen en este navegador.")),{code:'cap'});
  const keep=[...new Set(heads.flatMap(driveArchives).concat(recoverHeads??[]))].sort();
  if(keep.length>18||keep.some(id=>!(/^[A-Za-z0-9_-]{1,105}$/.test(id))))throw Object.assign(Error(ui("Hay demasiadas versiones en conflicto. No se ha modificado ningún dato.")),{code:'cap'});
  const archived=Object.fromEntries(keep.map((id,i)=>['retired'+i,id]));
  const boundary='hexlog_'+crypto.randomUUID().replaceAll('-','');
  const metadata={name:appName,parents:['appDataFolder'],mimeType:'application/json',appProperties:{kind,...(parent?{parent}:{}),...archived}};
  const parts=['--'+boundary,'Content-Type: application/json; charset=UTF-8','',JSON.stringify(metadata),'--'+boundary,'Content-Type: application/json; charset=UTF-8','',payload,'--'+boundary+'--',''];
  return (await request(upload+'?uploadType=multipart&fields=id,createdTime,size,appProperties',{method:'POST',
    headers:{'Content-Type':'multipart/related; boundary='+boundary},body:parts.join('\r\n')})).json();
 }
 async function account(){
  const q=new URLSearchParams({fields:'user(permissionId,emailAddress,displayName,photoLink)'});
  const result=await (await request('https://www.googleapis.com/drive/v3/about?'+q)).json();
  return {permissionId:result?.user?.permissionId,avatar:driveAvatar(result?.user)};
 }
 async function profile(){
  const q=new URLSearchParams({fields:'user(emailAddress,displayName,photoLink)'});
  const result=await (await request('https://www.googleapis.com/drive/v3/about?'+q)).json();
  return driveAvatar(result?.user);
 }
 return {list,read,append,remove,profile,account};
}
