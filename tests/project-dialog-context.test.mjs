import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,makeStateStore,switchProfile} from '../state.mjs';
import {captureProjectContext,checkProjectContext} from '../project-dialog.mjs';

test('la creación fija producto, ruta y cantidad del diálogo, no el borrador mutable',()=>{
 const state=initial(), original={productionLines:[{productId:'siren',quantity:1,routeId:'base'}]};
 const open=captureProjectContext(state,original);
 original.productionLines[0].productId='nakki';
 assert.equal(open.fields.productionLines[0].productId,'siren');
 assert.doesNotThrow(()=>checkProjectContext(state,open));
});

test('la escritura detecta un cambio de guerra o facción aunque la vista todavía sea antigua',async()=>{
 for(const profile of [{faction:'warden',war:'143'},{faction:'colonial',war:'199'}]){
  let raw=null;
  const storage={getItem:()=>raw,setItem:(key,value)=>{raw=value}};
  const writer=makeStateStore({storage,locks:null}), otherTab=makeStateStore({storage,locks:null});
  await otherTab.transact(n=>switchProfile(n,'colonial','143'));
  const open=captureProjectContext(writer.read().state);
  await otherTab.transact(n=>switchProfile(n,profile.faction,profile.war));
  const before=raw;
  await assert.rejects(writer.transact(n=>{checkProjectContext(n,open);n.projects.push({name:'No guardar'});}),/Cambió la guerra o la facción/);
  assert.equal(raw,before);
 }
});

test('un cambio no relacionado de otra pestaña no invalida el formulario',async()=>{
 let raw=null;
 const storage={getItem:()=>raw,setItem:(key,value)=>{raw=value}};
 const writer=makeStateStore({storage,locks:null}), otherTab=makeStateStore({storage,locks:null});
 const open=captureProjectContext(writer.read().state);
 await otherTab.transact(n=>{n.sites['Dry Dock']=true});
 await writer.transact(n=>{
  checkProjectContext(n,open);
  n.projects.push({id:'goal',name:'Carbón',faction:n.faction,war:n.war,items:{},target:{coal:5000}});
 });
 assert.equal(writer.read().state.projects.at(-1).target.coal,5000);
 assert.equal(writer.read().state.sites['Dry Dock'],true);
});
