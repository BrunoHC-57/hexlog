import test from 'node:test';
import assert from 'node:assert/strict';
import {plan,cargo} from '../core.mjs';
import {materials,products,presets,recipes} from '../catalog.mjs';
const siren={siren:1,tenta:2};

test('Siren + two Tenta: direct costs and every raw leaf',()=>{
  const result=plan(siren);
  assert.deepEqual(result.direct,{pcons:44,a1:85,a2:100,a3:55,rareAlloys:4,smallEngineColonial:2,smallPartsColonial:5,hemats:28});
  assert.deepEqual(result.raw,{salvage:12765,components:8415,sulfur:3740,coal:7200,petrol:5000,heavyOil:4218,rareAlloys:4});
  assert.deepEqual(result.missing,result.raw);
  assert.equal(result.steps.find(x=>x.id==='pcons').quantity,459);
});

test('same machine demand rounds after aggregating; leftover is explicit',()=>{
  const result=plan({tenta:2});
  const pcons=result.steps.find(x=>x.id==='pcons');
  assert.equal(pcons.batches,2);
  assert.equal(result.surplus.pcons,2);
  assert.equal(result.raw.components,110);
  assert.equal(result.raw.heavyOil,12);
});

test('intermediate inventory cancels its own ingredient demand and raw inventory is deducted once',()=>{
  const choices={pcons:'base-pcons'};
  const result=plan(siren,choices,{salvage:5000,a3:40,pcons:2});
  assert.deepEqual(result.used,{salvage:5000,a3:40,pcons:2});
  assert.equal(result.raw.sulfur,3740);
  assert.equal(result.missing.sulfur,2940);
  assert.equal(result.raw.heavyOil,3300);
  assert.equal(result.steps.find(x=>x.id==='a3').quantity,140);
  assert.equal(result.steps.find(x=>x.id==='pcons').quantity,457);
  assert.equal(result.missing.components,9140);
});

test('availability of rare recipe is opt-in and external stops recursion',()=>{
  const {raw} = plan(siren,{rareAlloys:'blast-rares',pcons:'external'});
  assert.equal(raw.rareMetal,80);
  assert.equal(raw.pcons,479);
  assert.equal(raw.heavyOil,3300);
  assert.ok(!('components' in raw));
  assert.ok(!('rareAlloys' in raw));
});

test('large compact train has correct combined assembly materials and seven hours of station runs',()=>{
  const train = presets.find(x=>x.id==='train-kit');
  const result = plan(train.items);
  assert.deepEqual(result.direct,{pcons:240,a1:60,a2:30,a3:20,a4:50});
  assert.equal(result.steps.filter(x=>x.kind==='product').reduce((t,x)=>t+x.minutes,0),420);
});

test('reverse work order places inputs before a recipe that uses them',()=>{
  const rows=plan({lance:1}).steps.map(x=>x.id);
  for (const [ingredient,over] of [['coke','scons'],['pcons','scons'],['scons','a5'],['a5','lance']]) {
    assert.ok(rows.indexOf(ingredient)>=0 && rows.indexOf(ingredient)<rows.indexOf(over));
  }
});

test('cargo derives correct capacities and never implies a full extra load on exact multiples',()=>{
  assert.equal(cargo('salvage',12000).remainder,2000);
  assert.equal(cargo('salvage',12000).loads,3);
  assert.equal(cargo('petrol',5000).loads,1);
  assert.equal(cargo('heavyOil',4218).full,1);
  assert.equal(cargo('heavyOil',4218).remainder,1218);
  assert.equal(cargo('heavyOil',4218).transportQuantity,4230);
  assert.equal(cargo('water',5000).loads,1);
  assert.equal(cargo('pcons',121).carrier,'Palé');
  assert.equal(cargo('rareAlloys',4).carrier,'Palé');
});

test('all catalog products calculate, do not emit negative amounts and have materials',()=>{
  for (const [id, product] of Object.entries(products)) {
    assert.ok(Object.keys(product.inputs).every(x=>Object.hasOwn(materials,x)));
    assert.ok(Object.values(plan({[id]:1}).missing).every(n=>Number.isSafeInteger(n)&&n>0));
  }
});

test('invalid inputs, unknown references and cyclic recipes fail safely',()=>{
  assert.throws(()=>plan({siren:1.5}),/Cantidad/);
  assert.throws(()=>plan({siren:Number.MAX_SAFE_INTEGER}),/Cantidad/);
  assert.throws(()=>plan({siren:-1}),/Cantidad/);
  assert.throws(()=>plan({other:1}),/desconocido/);
  assert.throws(()=>plan({toString:1}),/desconocido/);
  assert.throws(()=>plan(siren,{a3:'bad'}),/desconocida/);
  assert.throws(()=>plan(siren,{}, {salvage:-1}),/Cantidad/);
  assert.throws(()=>plan(null),/objeto/);
  recipes.cmats.push({id:'bad-cycle',out:1,inputs:{a3:1}});
  try { assert.throws(()=>plan(siren,{cmats:'bad-cycle'}),/Ciclo/); }
  finally {recipes.cmats.pop();}
});

test('liquid bidones and full containers have distinct, verified capacities',()=>{
  const sizes={water:50,petrol:50,diesel:100,heavyOil:30,enrichedOil:30};
  for (const [id,size] of Object.entries(sizes)) {
    assert.equal(materials[id].canister,size);
    assert.equal(materials[id].capacity,size*100);
    const exact=cargo(id,size*100);
    assert.equal(exact.canisters,100);
    assert.equal(exact.transportFull,1);
    assert.equal(exact.transportRemainder,0);
    const partial=cargo(id,size*100+1);
    assert.equal(partial.remainder,1);
    assert.equal(partial.canisters,101);
    assert.equal(partial.transportFull,1);
    assert.equal(partial.transportRemainder,size);
    assert.equal(partial.loads,2);
  }
  assert.equal(cargo('heavyOil',2999).full,0);
  assert.equal(cargo('heavyOil',2999).transportFull,1);
  assert.equal(cargo('heavyOil',4218).canisters,141);
  assert.equal(cargo('heavyOil',4218).transportRemainder,1230);
  assert.equal(cargo('salvage',5000).canisters,null);
});
