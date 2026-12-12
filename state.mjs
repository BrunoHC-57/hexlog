export const STATE_STORAGE_KEY='hexlog.state.v1';
export const PROJECT_MATERIAL_CAP=1e9;
export const PROJECT_CREATE_LIMIT=10;
const KEY=STATE_STORAGE_KEY;
const LOCAL_REVISION='_hexlogLocalRevision';
export const id=()=>globalThis.crypto?.randomUUID?.()||`log-${Date.now()}-${Math.random().toString(36).slice(2)}`;
export const initial=()=>({version:1,faction:'colonial',factionChosen:false,war:'143',stock:{},transit:{},projects:[],diary:[],depots:[],depotPiles:[],containerLog:{},pins:[],profiles:{},knownTech:{},sites:{},queue:[]});
const bad=new Set(['__proto__','constructor','prototype']);
export function validate(data){
  if(!data||typeof data!=='object'||data.version!==1)throw Error('Esta copia no es compatible con HEXLOG v1.');
  const clean=JSON.parse(JSON.stringify(data),(k,v)=>bad.has(k)?undefined:v);
  if(!['colonial','warden'].includes(clean.faction)||!Array.isArray(clean.projects)||!Array.isArray(clean.diary)||!clean.stock||typeof clean.stock!=='object'||Array.isArray(clean.stock))throw Error('La copia no tiene los datos esperados.');
  function dict(d){return d&&typeof d==='object'&&!Array.isArray(d)&&Object.entries(d).every(([k,n])=>/^[\w.:-]{1,80}$/.test(k)&&Number.isSafeInteger(n)&&n>=0&&n<=1e9);}
  if(!dict(clean.stock)||!dict(clean.transit||{})||clean.projects.some(p=>!p||typeof p.id!=='string'||typeof p.name!=='string'||typeof p.war!=='string'||(p.includeChassis!==undefined&&typeof p.includeChassis!=='boolean')||!dict(p.reserved||{})||(p.materials!==undefined&&!dict(p.materials))||!dict(p.items||{})||!dict(p.target||{})||!Array.isArray(p.tasks||[])||p.tasks?.some(t=>!t||typeof t.text!=='string')))throw Error('La copia contiene proyectos o cantidades no válidos.');
  for(const p of clean.projects){
    for(const field of ["items","target","materials","reserved"]){if(p[field]===null)throw Error("La copia contiene un proyecto con campos no válidos.");}
    p.items??={};
    p.tasks??=[];
    if(p.productionLines===undefined)continue;
    const validKey=(k,max)=>typeof k==='string'&&k.length<=max&&/^[\w.:-]+$/.test(k)&&!bad.has(k);
    if(!Array.isArray(p.productionLines)||!p.productionLines.length||p.productionLines.length>2000)
      throw Error('La copia contiene una operación de fabricación no válida.');
    const ids=new Set(), totals=Object.create(null);
    for(const row of p.productionLines){
      if(!row||!validKey(row.id,160)||ids.has(row.id)||!validKey(row.productId,80)||!validKey(row.routeId,160)||
         !Number.isSafeInteger(row.quantity)||row.quantity<1||row.quantity>1000000)
        throw Error('La copia contiene una línea de fabricación no válida.');
      ids.add(row.id);
      totals[row.productId]=(totals[row.productId]||0)+row.quantity;
    }
    const items=p.items||{};
    if(Object.keys(items).length!==Object.keys(totals).length||
       Object.entries(totals).some(([k,n])=>!Object.hasOwn(items,k)||items[k]!==n))
      throw Error('Las líneas de fabricación no suman la cantidad guardada.');
  }
  if(clean.profiles&&(!clean.profiles||typeof clean.profiles!=='object'||Array.isArray(clean.profiles)||Object.entries(clean.profiles).some(([k,p])=>! /^(colonial|warden):[0-9]{1,6}$/.test(k)||!p||!dict(p.stock)||!dict(p.transit))))throw Error('La copia contiene inventarios no válidos.');
  if(clean.diary.some(d=>!d||typeof d!=='object')||(clean.pins&&!Array.isArray(clean.pins))||(clean.queue&&!Array.isArray(clean.queue)))throw Error('La copia contiene registros no válidos.');
  if(clean.depots!==undefined){
    const text=(x,max)=>typeof x==='string'&&x.trim().length>0&&x.length<=max;
    if(!Array.isArray(clean.depots)||clean.depots.length>10000||clean.depots.some(r=>!r||!text(r.id,150)||!text(r.war,24)||!['colonial','warden'].includes(r.faction)||!text(r.location,160)||!text(r.stockpile,160)||!['public','private'].includes(r.visibility)||!text(r.item,160)||!['crate','unit'].includes(r.unit)||!Number.isSafeInteger(r.quantity)||r.quantity<1||r.quantity>1e9)) throw Error('La copia contiene depósitos no válidos.');
    clean.depots=clean.depots.map(({id,war,faction,location,stockpile,visibility,item,quantity,unit,category,depotType})=>({id,war,faction,location,stockpile,visibility,item,quantity,unit,...(text(category,80)?{category}:{}),...(['storage','seaport','aircraft'].includes(depotType)?{depotType}:{})}));
  }
  if(clean.depotPiles!==undefined){
    const text=x=>typeof x==='string'&&x.trim().length>0&&x.length<=160;
    if(!Array.isArray(clean.depotPiles)||clean.depotPiles.length>10000||clean.depotPiles.some(p=>!p||!/^\d{1,6}$/.test(p.war)||!['colonial','warden'].includes(p.faction)||!text(p.location)||!text(p.stockpile)||!['public','private'].includes(p.visibility)))
      throw Error('La copia contiene fichas de depósitos no válidas.');
    clean.depotPiles=clean.depotPiles.map(({war,faction,location,stockpile,visibility,depotType})=>({war:String(war),faction,location,stockpile,visibility,...(['storage','seaport','aircraft'].includes(depotType)?{depotType}:{})}));
  }
  for(const name of ['queue','pins'])if(clean[name]!==undefined&&!Array.isArray(clean[name]))
    throw Error('La copia contiene una lista no válida: '+name+'.');
  for(const name of ['profiles','knownTech','sites'])if(clean[name]!==undefined&&(!clean[name]||typeof clean[name]!=='object'||Array.isArray(clean[name])))
    throw Error('La copia contiene ajustes no válidos: '+name+'.');
  if(typeof clean._hexlogDrivePause!=='string')delete clean._hexlogDrivePause;
  if(clean.containerLog!==undefined&&!dict(clean.containerLog))throw Error('La copia contiene recuentos de contenedores no válidos.');
  return {...initial(),...clean};
}
// The revision is stored in the same localStorage item as the state. Keep it
// out of exports/UI and use the exact serialized value for old-tab detection.
function readSnapshot(storage,key=KEY){
 const raw=storage.getItem(key);
 if(!raw)return {raw,state:initial()};
 const state=validate(JSON.parse(raw));
 delete state[LOCAL_REVISION];
 return {raw,state};
}
function writeSnapshot(storage,state,key=KEY){
 const raw=JSON.stringify({...state,[LOCAL_REVISION]:id()});
 storage.setItem(key,raw);
 return {raw,state};
}
export function load(){return readSnapshot(globalThis.localStorage).state;}
export function save(state){writeSnapshot(globalThis.localStorage,state);}

export function makeStateStore({storage=globalThis.localStorage,locks=globalThis.navigator?.locks,key=KEY}={}){
 async function exclusive(callback){
  if(locks&&typeof locks.request==='function'){
   let started=false;
   try{return await locks.request(key,{mode:'exclusive'},()=>{started=true;return callback();});}
   catch(error){
    // Some sandboxed contexts expose Web Locks but deny requests. Do not retry
    // a callback that was already called and could have performed its write.
    if(started||!['SecurityError','NotSupportedError'].includes(error?.name))throw error;
   }
  }
  // Older browsers may not offer Web Locks. Always reload just before applying
  // a change, and retry if another write is detected before ours.
  return callback();
 }
 function transact(mutate,{allowUnreadable=false,expectedRaw}={}){
  return exclusive(()=>{
   for(let attempt=0;attempt<3;attempt++){
    let before;
    try{before=readSnapshot(storage,key);}
    catch(error){
     if(!allowUnreadable)throw error;
     before={state:initial(),raw:storage.getItem(key),unreadable:true};
    }
    if(expectedRaw!==undefined&&before.raw!==expectedRaw)
     throw Error('Otra pestaña guardó cambios desde que abriste la confirmación. Cancela y selecciona de nuevo la copia antes de importar.');
    const next=structuredClone(before.state);
    const mutation=mutate(next);
    if(typeof mutation?.then==='function')throw Error('La modificación del guardado debe ser síncrona.');
    if(storage.getItem(key)!==before.raw)continue;
    return {snapshot:writeSnapshot(storage,next,key),prior:before.unreadable?null:before.state};
   }
   throw Error('Otra pestaña cambió los datos al guardar. Vuelve a intentarlo.');
  });
 }
 function undo(expectedRaw,prior,guard=()=>{}){
  return exclusive(()=>{
   guard();
   const current=readSnapshot(storage,key);
   if(current.raw!==expectedRaw)return {undone:false,snapshot:current};
   return {undone:true,snapshot:writeSnapshot(storage,structuredClone(prior),key)};
  });
 }
 return {read:()=>readSnapshot(storage,key),raw:()=>storage.getItem(key),transact,undo};
}
export function available(state,projectId=null){
  const found={...state.stock};
  for(const p of state.projects){if(p.id===projectId||p.done||p.demo||p.war!==state.war||p.faction!==state.faction)continue;
    for(const [k,n] of Object.entries(p.reserved||{})) found[k]=Math.max(0,(found[k]||0)-n);
  }
  return found;
}
export function switchProfile(state,faction,war){
  if (state.faction===faction && state.war===war) return;
  const profiles=state.profiles||={};
  profiles[state.faction+':'+state.war]={stock:state.stock,transit:state.transit,knownTech:state.knownTech,sites:state.sites};
  const next=profiles[faction+':'+war]||{};
  for(const key of ['stock','transit','knownTech','sites']) state[key]=next[key]||{};
  state.faction=faction;state.war=war;
}
// A project stays editable on the board without changing the app's active war.
export function projectScopeState(state,project,{write=false}={}){
 const faction=project.faction,war=project.war;
 if(faction===state.faction&&war===state.war)return state;
 if(!['colonial','warden'].includes(faction)||!/^\d{1,6}$/.test(war))throw Error('La guerra o facción del proyecto no es válida.');
 const key=faction+':'+war;
 let profile=state.profiles?.[key];
 if(!profile&&write){
  state.profiles||={};profile=state.profiles[key]={stock:{},transit:{},knownTech:{},sites:{}};
 }
 return {...state,faction,war,stock:profile?.stock||{},transit:profile?.transit||{}};
}
export function reservation(state,key){return (state.stock[key]||0)-(available(state)[key]||0);}
export function count(state,key,n,{stage='stock',projectId=null}={}){
  if(!Number.isSafeInteger(n)||n===0)throw Error('Introduce una cantidad entera distinta de cero.');
  const bucket=state[stage];if(!bucket)throw Error('Estado de carga no válido.');
  if(stage==='stock'&&n<0&&-n>(available(state)[key]||0))throw Error('Esa cantidad está reservada o no está en la fac.');
  const total=(bucket[key]||0)+n;
  if(!Number.isSafeInteger(total)||total<0||total>1e9)throw Error('Cantidad fuera de rango o insuficiente.');
  bucket[key]=total;
  if(stage==='stock'&&n>0&&projectId){
    const p=state.projects.find(p=>p.id===projectId);if(!p||p.done)throw Error('El proyecto ya no está activo.');
    const res=p.reserved||={};res[key]=(res[key]||0)+n;
  }
}
export function transfer(state,key,n,projectId){
  if(!Number.isSafeInteger(n)||n<1||(state.transit[key]||0)<n)throw Error('No hay tanta cantidad en tránsito.');
  count(state,key,-n,{stage:'transit'});
  count(state,key,n,{projectId});
}

export function recordContainer(state,war=state.war){
  const key=String(war);
  if(!/^[0-9]{1,6}$/.test(key))return;
  const log=state.containerLog||={};
  if((log[key]||0)<1e9)log[key]=(log[key]||0)+1;
}
export function containerCount(state,war=state.war){
  return state.containerLog?.[String(war)]||0;
}

// Existing projects retain the amounts explicitly added to them. Never seed a new
// project from the old shared stock or from another project.
export function projectRecorded(project){
 return {...(project.materials??project.reserved??{})};
}
export function recordProjectMaterial(project,key,n){
 if(!project||project.done)throw Error('Este proyecto ya está terminado.');
 if(!/^[a-zA-Z0-9._:-]{1,80}$/.test(key)||['__proto__','constructor','prototype'].includes(key)||!Number.isSafeInteger(n)||n<=0)throw Error('Cantidad no válida.');
 const recorded=projectRecorded(project),newQty=(recorded[key]||0)+n;
 if(!Number.isSafeInteger(newQty)||newQty>PROJECT_MATERIAL_CAP)throw Error('Cantidad fuera de rango.');
 project.materials={...recorded,[key]:newQty};
}
