import {test} from 'node:test';
import assert from 'node:assert/strict';
import {products} from '../catalog.mjs';
import {chassisFor} from '../chassis.mjs';
import {plan} from '../core.mjs';
import {makeOperation,operationPlan} from '../calculator.mjs';
import {projectMaterials} from '../project-tools.mjs';
import {initial,validate} from '../state.mjs';

test('Spatha includes one actual Falchion per upgrade, not a Hatchet',()=>{
 const calc=makeOperation();
 calc.items={spatha:2};
 const full=operationPlan(calc), upgrade=plan(calc.items);
 const falchion=chassisFor('spatha');
 assert.match(products[falchion].name,/Falchion/);
 assert.match(products[chassisFor('pelekys')].name,/Hatchet/);
 assert.deepEqual(full.direct,{pcons:24,a1:20,a4:16,rmats:270});
 assert.deepEqual(upgrade.direct,{pcons:24,a1:20,a4:16});
 assert.equal(full.raw.components-upgrade.raw.components,5400);
 assert.equal(full.products.length,1);
 assert.equal(full.products[0].chassis[0].requested,2);
 assert.deepEqual(full.products[0].chassis[0].inputs,{rmats:270});
 assert.deepEqual(full.steps.filter(x=>['product','chassis'].includes(x.kind)).map(x=>[x.kind,x.id,x.quantity]),[
  ['chassis',falchion,2],['product','spatha',2]
 ]);
});
test('all catalogued upgrades resolve a faction-appropriate chassis with a priced recipe',()=>{
 function covered(x){
  assert(!x.unpriced);
  assert(x.id&&x.requested>0);
  for(const nested of x.chassis||[])covered(nested);
 }
 for(const [id,p] of Object.entries(products))if(p.baseVehicle){
  const upgraded=plan({[id]:1},{},{},{},{includeChassis:true}).products[0];
  assert(upgraded.chassis?.length);
  for(const base of upgraded.chassis)covered(base);
 }
});
test('one Falchion ordered in addition is not consumed by an upgrade, and a saved project preserves scope',()=>{
 const falchion=chassisFor('spatha');
 const project={id:'sp',name:'Spatha + Falchion',war:'144',faction:'colonial',items:{spatha:1,[falchion]:1},includeChassis:true};
 const state=initial();state.projects.push(project);
 const restored=validate(JSON.parse(JSON.stringify(state))).projects[0];
 assert.equal(restored.includeChassis,true);
 const full=plan(restored.items,{},{rmats:135},{},{includeChassis:restored.includeChassis});
 assert.equal(full.direct.rmats,270);
 assert.deepEqual(full.products.map(p=>p.id),['spatha',falchion]);
 const fields=projectMaterials(restored,full);
 assert(fields.processed.includes('rmats'));
 assert(!fields.processed.includes(falchion));
});

test('la aclaración atribuye Rmats al chasis y el aviso MPF no altera el cálculo individual',async()=>{
 const {chassisUses}=await import('../chassis.mjs');
 const calc=makeOperation();
 calc.items={spatha:1};
 assert.equal(chassisUses(operationPlan(calc)).mpf.length,0);
 // Both upgrades share one chassis model, and the warning groups them.
 calc.items={spatha:1,talos:1};
 const result=operationPlan(calc);
 const details=chassisUses(result);
 assert.equal(details.byMaterial.rmats[0].quantity,270);
 assert.equal(details.byMaterial.rmats[0].count,2);
 assert.match(details.byMaterial.rmats[0].name,/Falchion/);
 assert.equal(details.mpf.length,0);
 assert.equal(result.direct.rmats,270);
 calc.items={spatha:7,talos:7};
 assert.equal(chassisUses(operationPlan(calc)).mpf.length,0);
 calc.items={spatha:8,talos:7};
 const atMinimum=operationPlan(calc);
 const [warning]=chassisUses(atMinimum).mpf;
 assert.equal(warning.minimum,15);
 assert.equal(warning.produced,15);
 assert.equal(warning.individualInputs.rmats,2025);
 assert.equal(warning.mpfInputs.rmats,971);
 assert.equal(atMinimum.direct.rmats,2025);
});


test('un chasis estándar activa la comparación en 9, no en 8',async()=>{
 const {chassisUses}=await import('../chassis.mjs');
 const calc=makeOperation();
 calc.items={pelekys:8};
 assert.equal(chassisUses(operationPlan(calc)).mpf.length,0);
 calc.items={pelekys:9};
 const [warning]=chassisUses(operationPlan(calc)).mpf;
 assert.match(warning.name,/Hatchet/);
 assert.equal(warning.minimum,9);
 assert.equal(warning.produced,9);
});
