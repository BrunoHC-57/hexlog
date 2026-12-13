import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,makeStateStore,STATE_STORAGE_KEY,recordProjectMaterial,projectRecorded} from '../state.mjs';

const state=()=>({...initial(),projects:[{
 id:'p1',name:'Depósito de prueba',faction:'colonial',war:'143',items:{},target:{heavyOil:6000},
 materials:{heavyOil:3000},tasks:[],done:false
}]});
function storageWith(data){
 let raw=JSON.stringify(data);
 return {
  getItem(key){assert.equal(key,STATE_STORAGE_KEY);return raw;},
  setItem(key,next){assert.equal(key,STATE_STORAGE_KEY);raw=next;}
 };
}
function lockQueue(){
 let tail=Promise.resolve(),count=0;
 return {
  get calls(){return count;},
  request(name,options,callback){
   assert.equal(name,STATE_STORAGE_KEY);
   assert.deepEqual(options,{mode:'exclusive'});
   count++;
   const current=tail.then(callback);
   tail=current.catch(()=>{});
   return current;
  }
 };
}
const load=n=>data=>recordProjectMaterial(data.projects[0],'heavyOil',n);

test('two tabs starting at 3,000 L retain +30 and +60 even when saves overlap',async()=>{
 const storage=storageWith(state()),locks=lockQueue();
 const left=makeStateStore({storage,locks}),right=makeStateStore({storage,locks});
 assert.equal(left.read().state.projects[0].materials.heavyOil,3000);
 assert.equal(right.read().state.projects[0].materials.heavyOil,3000);
 const [one,two]=await Promise.all([left.transact(load(30)),right.transact(load(60))]);
 assert.equal(locks.calls,2);
 assert.equal(two.prior.projects[0].materials.heavyOil,3030);
 assert.equal(projectRecorded(left.read().state.projects[0]).heavyOil,3090);
 assert.notEqual(one.snapshot.raw,two.snapshot.raw);
 assert.equal(Object.keys(left.read().state).some(k=>k.includes('Revision')),false);
});

test('undo from a stale tab never overwrites newer data, while latest undo preserves earlier edits',async()=>{
 const storage=storageWith(state()),locks=lockQueue();
 const a=makeStateStore({storage,locks}),b=makeStateStore({storage,locks});
 const first=await a.transact(load(30));
 const second=await b.transact(load(60));
 const stale=await a.undo(first.snapshot.raw,first.prior);
 assert.equal(stale.undone,false);
 assert.equal(stale.snapshot.state.projects[0].materials.heavyOil,3090);
 const recent=await b.undo(second.snapshot.raw,second.prior);
 assert.equal(recent.undone,true);
 assert.equal(recent.snapshot.state.projects[0].materials.heavyOil,3030);
 // Identical data does not re-enable a long-invalidated undo after an ABA change.
 assert.notEqual(recent.snapshot.raw,first.snapshot.raw);
 assert.equal((await a.undo(first.snapshot.raw,first.prior)).undone,false);
});

test('fallback reads current localStorage before mutating, rather than a tab snapshot',async()=>{
 const storage=storageWith(state());
 const a=makeStateStore({storage,locks:null}),b=makeStateStore({storage,locks:null});
 a.read();b.read();
 await a.transact(load(30));
 await b.transact(load(60));
 assert.equal(a.read().state.projects[0].materials.heavyOil,3090);
});

test('null latest project prevents resurrection; one failed transaction does not poison the lock',async()=>{
 const storage=storageWith(state()),locks=lockQueue();
 const a=makeStateStore({storage,locks}),b=makeStateStore({storage,locks});
 await b.transact(data=>{data.projects=[];});
 await assert.rejects(a.transact(load(30)),/terminado/);
 await a.transact(data=>{data.war='144';});
 assert.deepEqual(b.read().state.projects,[]);
 assert.equal(b.read().state.war,'144');
});

test('corrupt on-disk state is not overwritten by an ordinary mutation; explicit import can restore it',async()=>{
 const storage=storageWith(state());
 storage.setItem(STATE_STORAGE_KEY,'broken');
 const saver=makeStateStore({storage,locks:null});
 await assert.rejects(saver.transact(load(30)));
 assert.equal(storage.getItem(STATE_STORAGE_KEY),'broken');
 const result=await saver.transact(data=>Object.assign(data,state()),{allowUnreadable:true});
 assert.equal(result.prior,null);
 assert.equal(result.snapshot.state.projects[0].materials.heavyOil,3000);
});

test('browser contexts that deny access to Web Locks still reload before committing',async()=>{
 const storage=storageWith(state());
 const denied={request(){return Promise.reject(new DOMException('Denied','SecurityError'));}};
 const store=makeStateStore({storage,locks:denied});
 await store.transact(load(30));
 assert.equal(store.read().state.projects[0].materials.heavyOil,3030);
});
