import test from 'node:test';
import assert from 'node:assert/strict';
import {initial, validate, makeStateStore} from '../state.mjs';
import {plan} from '../core.mjs';
import {operationProjectFields, makeOperation, addOperationLine} from '../calculator.mjs';

const project=(n, props={})=>({
 id:'qa-'+n,name:'QA '+n,war:'143',faction:'colonial',items:{},target:{salvage:5000},materials:{},tasks:[],done:false,...props,
});
let serial=0;
async function app(rawState){
 let raw=JSON.stringify(rawState);
 const events={},nodes={},creationError={},creationSubmit={};
 const el=(tag)=>({tag,innerHTML:'',value:'',dataset:{},querySelectorAll:()=>[],addEventListener(){},
  showModal(){nodes.dialog=this;},close(){},remove(){if(tag==='dialog')delete nodes.dialog;}});
 Object.defineProperty(globalThis,'navigator',{value:{},configurable:true});
 globalThis.document={
  querySelector:q=>q.startsWith('dialog')?nodes.dialog:(nodes[q]??=el(q)),
  addEventListener:(k,fn)=>events[k]=fn,createElement:tag=>el(tag),body:{append(){}},documentElement:{dataset:{}},
 };
 globalThis.window={addEventListener(){}};
 globalThis.location={hash:'#projects',protocol:'file:'};
 const storage=globalThis.localStorage={getItem:()=>raw,setItem:(_,s)=>{raw=s;}};
 globalThis.FormData=class {constructor(form){this.values=form.entries??{};}get(k){return this.values[k]??null;}};
 await import('../app.mjs?projects-audit='+ ++serial);
 return {
  click:(action,k='')=>events.click({target:{closest:()=>({dataset:{action,k}})}}),
  submit:(form,entries)=>events.submit({preventDefault(){},target:{dataset:{form},entries,closest:()=>['build','goal'].includes(form)?{
   projectContext:makeStateStore({storage,locks:null}).read().state,
   querySelector:q=>q==='[data-creation-error]'?creationError:creationSubmit
  }:nodes.dialog}}),
  html:()=>nodes.main.innerHTML,
  read:()=>makeStateStore({storage,locks:null}).read().state,
  raw:()=>raw,
  toast:()=>creationError.textContent??nodes['#toast']?.textContent,
 };
}

test('el cierre naval conserva las cantidades anotadas y presenta las demás como histórico',async()=>{
 const qa=await app({...initial(),projects:[project('ship',{target:{},items:{trident:1},materials:{navalHull:2}})]});
 assert.match(qa.html(),/2 \/ 15/);
 await qa.click('finish');
 await qa.submit('finish');
 assert.match(qa.html(),/Piezas anotadas al cierre/);
 assert.match(qa.html(),/Sin anotar al cierre/);
 assert.match(qa.html(),/2 \/ 15/);
 assert.doesNotMatch(qa.html(),/<th>Faltan<\/th>/);
 assert.equal(qa.read().projects[0].materials.navalHull,2);
 assert.equal(qa.read().diary.length,0); // Los invitados no escriben en el Diario.
 await qa.click('undo');
 assert.equal(qa.read().diary.length,0);
 assert.match(qa.html(),/<th>Faltan<\/th>/);
});

test('un proyecto excepcionalmente grande avisa sin ocultar el coste ni alterar el registro',async()=>{
 const p=project('grand',{name:'Proyecto enorme',target:{},items:{hasta:1_000_000}});
 const qa=await app({...initial(),projects:[p]});
 assert.match(qa.html(),/Algún material del total de recursos desde cero supera el límite de 1\.000\.000\.000/);
 assert.match(qa.html(),/Puedes dividir el plan o registrar y convertir los recursos por tandas/);
 assert.match(qa.html(),/128\.527\.777\.800/);
 assert.equal(qa.read().projects[0].items.hasta,1_000_000);
 assert.deepEqual(qa.read().projects[0].materials,{});
 await qa.submit('build',{product:'hasta',amount:'1'});
 assert.doesNotMatch(qa.html(),/supera el límite/);
});
