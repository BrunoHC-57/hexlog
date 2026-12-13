import test from 'node:test';
import assert from 'node:assert/strict';
import {initial} from '../state.mjs';
import {products} from '../catalog.mjs';
import {makeOperationDrafts,addOperationLine,MAX_OPERATION_UNITS} from '../calculator.mjs';
import {makeIdeaBudgets,setIdeaMaterial,assessIdea,suggestIdeas,ideaEntries,openIdeaCalculation} from '../ideas.mjs';

test('idea materials have explicit quantities, liquid conversion, and separate faction/war budgets',()=>{
 const budgets=makeIdeaBudgets(), budget=budgets.forScope('colonial','143');
 assert.equal(setIdeaMaterial(budget,'heavyOil','2','canister'),60);
 assert.equal(setIdeaMaterial(budget,'heavyOil','75'),75);
 assert.equal(setIdeaMaterial(budget,'salvage','5000'),5000);
 assert.equal(setIdeaMaterial(budget,'salvage','0'),0);
 assert.deepEqual({...budget.materials},{heavyOil:75});
 assert.equal(budgets.forScope('colonial','143'),budget);
 for(const other of [budgets.forScope('colonial','144'),budgets.forScope('warden','143')])
  assert.deepEqual({...other.materials},{});
 for(const [key,n,unit] of [['__proto__',1],['heavyOil',''],['heavyOil',-1],['heavyOil',2.5],['heavyOil',100000000,'canister'],['coal',2,'canister']])
  assert.throws(()=>setIdeaMaterial(budget,key,n,unit));
 assert.equal(budget.materials.heavyOil,75);
});

test('ideas ignore legacy global stock, active project records and depot contents',()=>{
 const state=initial(), budget=makeIdeaBudgets().forScope(state.faction,state.war);
 state.stock={salvage:99999,bmats:99999};
 state.projects=[{reserved:{salvage:99999}}];
 state.depots=[{material:'salvage',amount:99999}];
 const before=JSON.stringify(state);
 assert.deepEqual(suggestIdeas(state.faction,budget,state),[]);
 assert.equal(setIdeaMaterial(budget,'salvage',1),1);
 assert.deepEqual(suggestIdeas(state.faction,budget,state),[]);
 budget.showNear=true;
 const ideas=suggestIdeas(state.faction,budget,state);
 assert.ok(ideas.length>0&&ideas.every(x=>x.relevant&&x.status==='missing'));
 assert.ok(ideas.some(x=>x.key==='city44Mag'&&x.missing.length));
 assert.equal(JSON.stringify(state),before);
});

test('status distinguishes materials, processing, access, and missing requirements',()=>{
 const key='city44Mag', raw={salvage:5000};
 const pending=assessIdea(key,raw);
 assert.equal(pending.status,'unconfirmed');
 assert.ok(pending.covered&&pending.missingSites.length>0);
 const sites=Object.fromEntries(pending.missingSites.map(x=>[x,true]));
 assert.equal(assessIdea(key,raw,{sites}).status,'processing');
 assert.equal(assessIdea(key,pending.bill.direct,{sites}).status,'ready');
 const siren=assessIdea('siren',{...products.siren.inputs},{sites:{'Aircraft Assembly':true}});
 assert.equal(siren.status,'unconfirmed');
 assert.deepEqual(siren.missingTech,['Siren']);
 assert.equal(assessIdea('siren',products.siren.inputs,{sites:{'Aircraft Assembly':true},knownTech:{Siren:true}}).status,'ready');
});

test('catalog stays faction-scoped and every offered candidate evaluates',()=>{
 for(const faction of ['warden','colonial']){
  const entries=ideaEntries(faction);
  assert.equal(new Set(entries.map(([k])=>k)).size,entries.length);
  for(const [key,p] of entries){
   assert.ok(p.faction===faction||p.faction==='common');
   assert.equal(assessIdea(key,{salvage:5000}).key,key);
  }
 }
 assert.ok(ideaEntries('colonial').some(([key])=>key==='siren'));
 assert.ok(!ideaEntries('warden').some(([key])=>key==='siren'));
});

test('opening ideas adds and merges only matching routes, and replacement stays faction scoped',()=>{
 const drafts=makeOperationDrafts(), w=drafts.forFaction('warden'), c=drafts.forFaction('colonial');
 const line=addOperationLine(w,'city44Mag',3);
 addOperationLine(c,'siren',2);
 w.choices.bmats='external';
 w.expanded.add(line.id);
 assert.equal(openIdeaCalculation(drafts,'warden','city762mm'),w);
 assert.equal(w.lines.length,2);
 assert.equal(openIdeaCalculation(drafts,'warden','city44Mag').lines[0].quantity,4);
 assert.equal(w.choices.bmats,'external');
 assert.ok(w.expanded.has(line.id));
 assert.throws(()=>openIdeaCalculation(drafts,'warden','siren',{replace:true}));
 assert.equal(drafts.forFaction('warden'),w);
 const replacement=openIdeaCalculation(drafts,'warden','city762mm',{replace:true});
 assert.equal(replacement.lines.length,1);
 assert.deepEqual(replacement.choices,{});
 assert.equal(c.lines[0].quantity,2);
});

test('a limit error never overwrites the existing operation',()=>{
 const drafts=makeOperationDrafts(), d=drafts.forFaction('colonial');
 addOperationLine(d,'city44Mag',MAX_OPERATION_UNITS);
 assert.throws(()=>openIdeaCalculation(drafts,'colonial','city44Mag'));
 assert.equal(d.lines[0].quantity,MAX_OPERATION_UNITS);
});
