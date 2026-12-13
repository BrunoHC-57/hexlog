import {makeStateStore,STATE_STORAGE_KEY,PROJECT_CREATE_LIMIT} from './state.mjs?v=0.1.69';

export const GUEST_WORKSPACE='guest';
export async function workspaceDigest(value,crypto=globalThis.crypto){
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
 return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}
export async function accountWorkspaceKey(permissionId,crypto=globalThis.crypto){
 if(typeof permissionId!=='string'||!permissionId.trim()||permissionId.length>300||!crypto?.subtle)
  throw Error('Google no devolvió un identificador de cuenta válido. La libreta de invitado no ha cambiado.');
 return workspaceDigest('hexlog-workspace-v1:'+permissionId,crypto);
}
export function workspaceStore(scope,storage=globalThis.localStorage,locks=globalThis.navigator?.locks){
 if(scope!==GUEST_WORKSPACE&&!/^[a-f0-9]{64}$/.test(scope))throw Error('Libreta no válida.');
 const key=scope===GUEST_WORKSPACE?STATE_STORAGE_KEY:STATE_STORAGE_KEY+'.account.'+scope;
 return {key,scope,...makeStateStore({storage,locks,key})};
}
export function copyGuestProjects(target,guest,selected){
 const ids=new Set(selected);
 if(!ids.size)throw Error('Marca al menos un proyecto.');
 const chosen=guest.projects.filter(p=>ids.has(p.id));
 const existing=new Set(target.projects.map(p=>p.id));
 if(chosen.length!==ids.size||new Set(chosen.map(p=>p.id)).size!==ids.size||chosen.some(p=>existing.has(p.id)))
  throw Error('Las fichas seleccionadas han cambiado o ya están en esta cuenta. Vuelve a abrir la lista.');
 const count=chosen.filter(p=>!p.done).length;
 if(count&&target.projects.filter(p=>!p.done).length+count>PROJECT_CREATE_LIMIT)
  throw Error('La selección supera el límite de diez proyectos activos. Marca menos fichas.');
 target.projects.push(...structuredClone(chosen));
 const unique=new Set(target.queue.map(q=>q.id));
 for(const q of guest.queue){if(ids.has(q.projectId)&&!unique.has(q.id)){target.queue.push(structuredClone(q));unique.add(q.id);}}
}


const legacyGroups=['depotPiles','depots','diary'];
function legacyKey(row,group){
 if(group==='diary')return row.id||JSON.stringify([row.type,row.world,row.war,row.name,row.quantity,row.at]);
 const slot=[row.faction,row.war,row.visibility,row.location,row.stockpile].map(v=>String(v??'').trim().toLowerCase());
 return JSON.stringify(group==='depots'?[...slot,row.unit,String(row.item??'').trim().toLowerCase()]:slot);
}
function missingLegacyRows(target,guest,group){
 const seen=new Set(target[group].map(row=>legacyKey(row,group)));
 return guest[group].filter(row=>{
  const id=legacyKey(row,group);
  if(seen.has(id))return false;
  seen.add(id);return true;
 });
}
export function legacyTransferCounts(target,guest){
 return {depots:missingLegacyRows(target,guest,'depotPiles').length+missingLegacyRows(target,guest,'depots').length,
  diary:missingLegacyRows(target,guest,'diary').length};
}
export function copyLegacyAccountRows(target,guest,selection){
 const wanted=new Set(selection.includes('depots')?['depotPiles','depots']:[]);
 if(selection.includes('diary'))wanted.add('diary');
 if(!wanted.size)throw Error('Marca Depósitos o Diario.');
 for(const group of legacyGroups){
  if(wanted.has(group))target[group].push(...structuredClone(missingLegacyRows(target,guest,group)));
 }
}
