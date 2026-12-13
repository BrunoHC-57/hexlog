import {test} from 'node:test';
import assert from 'node:assert/strict';
import {addOperationLine,changeOperationRoute,makeOperationDrafts,operationPlan,operationProjectFields} from '../calculator.mjs';
import {plan} from '../core.mjs';
import {initial,validate} from '../state.mjs';
import {products} from '../catalog.mjs';

test('same item in different routes persists through saving, editing a line does not change others',()=>{
 const calc=makeOperationDrafts().forFaction('colonial');
 const factory=addOperationLine(calc,'ammo120',120,'town');
 const facility=addOperationLine(calc,'ammo120',120,'large-shell');
 assert.notEqual(factory.id,facility.id);
 const expected={bmats:2880,hemats:480,cmats:240};
 assert.deepEqual(operationPlan(calc).direct,expected);
 const state=initial();
 state.projects.push({name:'Operación',id:'ready',war:'144',faction:'colonial',...operationProjectFields(calc)});
 const json=JSON.parse(JSON.stringify(state));
 const p=validate(json).projects[0];
 assert.deepEqual(p.items,{ammo120:240});
 assert.deepEqual(plan(p.items,p.choices,{},p.productChoices,{lines:p.productionLines}).direct,expected);
 assert.throws(()=>validate({...json,projects:[{...p,items:{ammo120:235}}]}),/no suman/);
 calc.expanded.add(factory.id);
 changeOperationRoute(calc,factory,'large-shell');
 assert.deepEqual(calc.lines,[{...facility,quantity:240}]);
 assert(calc.expanded.has(facility.id)&&!calc.expanded.has(factory.id));
 assert.deepEqual(operationPlan(calc).direct,{cmats:480,hemats:480});
});

test('each faction keeps a separate operation draft and reset affects only that faction',()=>{
 const drafts=makeOperationDrafts();
 const colonial=drafts.forFaction('colonial');
 addOperationLine(colonial,'ammo120',120,'large-shell');
 const other=drafts.forFaction('warden');
 assert.equal(other.lines.length,0);
 addOperationLine(other,'ammo150',5,'town');
 assert.equal(drafts.forFaction('colonial').lines[0].quantity,120);
 drafts.reset('warden');
 assert.deepEqual(drafts.forFaction('warden').lines,[]);
 assert.equal(drafts.forFaction('colonial').lines.length,1);
});

test('A0E-9 pieces have independent catalogue routes and recycling expands the prerequisite beams',()=>{
 const prefix='extra-common-a0e-9-rocket-';
 for(const key of ['body','booster','warhead'])assert.equal(products[prefix+key].routes.length,1);
 assert.notDeepEqual(products[prefix+'warhead'].inputs,products[prefix+'booster'].inputs);
 assert.notDeepEqual(products[prefix+'body'].inputs,products[prefix+'booster'].inputs);
 const recycled=plan({blackbolt:1},{pcons:'recycler-pcons'});
 assert.deepEqual(recycled.raw,{coal:5000,salvage:40900,heavyOil:5800});
 assert.equal(recycled.steps.find(step=>step.id==='metalBeamItem').quantity,250);
 assert(plan({blackbolt:1}).raw.components>0);
});
