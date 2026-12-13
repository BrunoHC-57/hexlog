import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {GUEST_WORKSPACE,accountWorkspaceKey,workspaceStore,copyGuestProjects} from '../account-workspace.mjs';
import {initial,STATE_STORAGE_KEY} from '../state.mjs';

const project=(id,done=false)=>({id,name:'Proyecto '+id,war:'143',faction:'colonial',items:{},target:{salvage:100},materials:{salvage:11},tasks:[{text:'ficticia',done:false}],done});
const storageFixture=()=>{const map=new Map();return {map,storage:{getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)}};};

test('guest retains its legacy storage and two accounts have separate records and locks',async()=>{
 const {map,storage}=storageFixture(),seen=[];
 const locks={request:(key,_,fn)=>{seen.push(key);return fn();}};
 const [a,b]=await Promise.all(['fixture-A','fixture-B'].map(k=>accountWorkspaceKey(k,webcrypto)));
 assert.notEqual(a,b);assert.equal(a,await accountWorkspaceKey('fixture-A',webcrypto));
 await assert.rejects(accountWorkspaceKey('',webcrypto),/identificador/);
 const guest=workspaceStore(GUEST_WORKSPACE,storage,locks),accountA=workspaceStore(a,storage,locks),accountB=workspaceStore(b,storage,locks);
 assert.equal(guest.key,STATE_STORAGE_KEY);
 await guest.transact(n=>n.projects.push(project('guest')));
 await accountA.transact(n=>n.projects.push(project('a')));
 await accountB.transact(n=>n.projects.push(project('b')));
 assert.deepEqual([guest,accountA,accountB].map(x=>x.read().state.projects.map(p=>p.id)),[['guest'],['a'],['b']]);
 assert.equal(new Set(seen).size,3);
 assert.doesNotMatch([...map.keys()].join(' '),/fixture-A|fixture-B/);
});

test('only selected projects and linked orders are copied; guest bytes and other modules remain unchanged',()=>{
 const guest={...initial(),projects:[project('a'),project('b')],queue:[{id:'q',projectId:'a'},{id:'r',projectId:'b'}],diary:[{}],depots:[{}]};
 const target={...initial(),projects:[project('other')]};
 const before=JSON.stringify(guest);
 copyGuestProjects(target,guest,['b']);
 assert.deepEqual(target.projects.map(p=>p.id),['other','b']);
 assert.deepEqual(target.projects[1].materials,{salvage:11});
 assert.deepEqual(target.projects[1].tasks,guest.projects[1].tasks);
 target.projects[1].tasks[0].done=true;
 assert.equal(JSON.stringify(guest),before);
 assert.deepEqual(target.queue,[{id:'r',projectId:'b'}]);assert.equal(target.diary.length,0);assert.equal(target.depots.length,0);
 assert.throws(()=>copyGuestProjects(target,guest,['b']),/ya están/);
});

test('the ten-active limit and missing selections never result in a partial copy',()=>{
 const target={...initial(),projects:Array.from({length:9},(_,i)=>project('old-'+i))};
 const guest={...initial(),projects:[project('new-a'),project('new-b'),project('new-complete',true)]};
 const before=JSON.stringify(target);
 assert.throws(()=>copyGuestProjects(target,guest,[]),/al menos/);
 assert.throws(()=>copyGuestProjects(target,guest,['new-a','missing']),/han cambiado/);
 assert.throws(()=>copyGuestProjects(target,guest,['new-a','new-b']),/límite/);
 assert.equal(JSON.stringify(target),before);
 copyGuestProjects(target,guest,['new-a','new-complete']);
 assert.equal(target.projects.filter(p=>!p.done).length,10);
 assert.equal(target.projects.length,11);
});

test('legacy projects with missing items normalize, but structurally broken input is rejected',async()=>{
 const {map,storage}=storageFixture();
 const guest=workspaceStore(GUEST_WORKSPACE,storage,null);
 const p=project('previous');delete p.items;
 map.set(guest.key,JSON.stringify({...initial(),projects:[p]}));
 assert.deepEqual(guest.read().state.projects[0].items,{});
 map.set(guest.key,JSON.stringify({...initial(),projects:[{...p,items:null}]}));
 assert.throws(()=>guest.read(),/campos no válidos/);
});
