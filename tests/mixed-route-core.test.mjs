import test from 'node:test';
import assert from 'node:assert/strict';
import {plan} from '../core.mjs';

const shellLines=[
  {id:'factory:1',productId:'ammo120',quantity:5,routeId:'town'},
  {id:'facility:1',productId:'ammo120',quantity:7,routeId:'large-shell'},
];

test('the same product can be manufactured on two routes without changing either line',()=>{
  const result=plan({ammo120:99},{},{},{ammo120:'city-mpf'},{lines:shellLines});
  assert.deepEqual(result.direct,{bmats:120,hemats:24,cmats:14});
  assert.deepEqual(result.raw,{salvage:380,sulfur:120});
  assert.deepEqual(result.products.map(({id,lineId,routeId,requested,produced})=>[id,lineId,routeId,requested,produced]),[
    ['ammo120','factory:1','town',5,5],
    ['ammo120','facility:1','large-shell',7,7],
  ]);
  assert.deepEqual(result.steps.filter(x=>x.kind==='product').map(x=>x.lineId),['factory:1','facility:1']);
  const net=plan({}, {},{bmats:40,cmats:4,hemats:5},{},{lines:shellLines});
  assert.deepEqual(net.missing,{salvage:260,sulfur:95});
});

test('each final route keeps its own batch minimum, then shared preparation rounds once',()=>{
  const ammo=plan({}, {}, {}, {}, {lines:[
    {id:'mpf',productId:'ammo120',quantity:1,routeId:'city-mpf'},
    {id:'town',productId:'ammo120',quantity:6,routeId:'town'},
  ]});
  assert.deepEqual(ammo.products.map(x=>[x.requested,x.produced,x.batches]),[[1,15,3],[6,10,2]]);
  assert.deepEqual(ammo.direct,{bmats:528,hemats:44});
  const shared=plan({}, {}, {}, {}, {lines:[
    {id:'a',productId:'tenta',quantity:1},{id:'b',productId:'tenta',quantity:1}
  ]});
  assert.equal(shared.steps.find(x=>x.id==='pcons').batches,2);
  assert.equal(shared.products.length,2);
});

test('legacy callers are unchanged and lines with no route fall back to selection or default',()=>{
  const legacy=plan({ammo120:5},{},{},{ammo120:'large-shell'});
  const selected=plan({},{},{},{ammo120:'large-shell'},{lines:[{id:'one',productId:'ammo120',quantity:5}]});
  const implicit=plan({},{},{},{},{lines:[{id:'one',productId:'ammo120',quantity:5}]});
  assert.deepEqual(selected.direct,legacy.direct);
  assert.equal(Object.hasOwn(legacy.products[0],'lineId'),false);
  assert.equal(selected.products[0].lineId,'one');
  assert.equal(implicit.products[0].routeId,'town');
  assert.deepEqual(plan({ammo120:5},{},{},{},{lines:[]}).direct,{});
});

test('invalid lines and route choices fail rather than merge or fall back silently',()=>{
  const forLines=lines=>plan({},{},{},{},{lines});
  assert.throws(()=>forLines([...shellLines,shellLines[0]]),/duplicado/);
  assert.throws(()=>forLines([null]),/Línea/);
  assert.throws(()=>forLines(null),/lista/);
  assert.throws(()=>forLines([{...shellLines[0],id:''}]),/Identificador/);
  assert.throws(()=>forLines([{...shellLines[0],quantity:0}]),/unidad/);
  assert.throws(()=>forLines([{...shellLines[0],quantity:1.5}]),/Cantidad/);
  assert.throws(()=>forLines([{...shellLines[0],productId:'own-property-missing'}]),/Producto/);
  assert.throws(()=>forLines([{...shellLines[0],routeId:'unknown'}]),/Ruta/);
});

test('chassis are priced with each line but are not separate finalized products',()=>{
  const scoped=plan({}, {}, {}, {}, {includeChassis:true,lines:[
    {id:'upgrade',productId:'spatha',quantity:1},
    {id:'shells',productId:'ammo120',quantity:5}
  ]});
  assert.equal(scoped.products.length,2);
  assert.equal(scoped.products[0].chassis[0].requested,1);
  assert.equal(scoped.direct.rmats,135);
  assert.ok(scoped.steps.some(x=>x.kind==='chassis'&&x.lineId==='upgrade'));
});

test('old Warhead routes resolve to the real Warhead recipe in mixed lines and legacy goals',()=>{
  const productId='extra-common-a0e-9-rocket-warhead';
  const base='verified-small-assembly-station-advanced-structure-manufactory';
  const initial=plan({[productId]:1},{},{},{[productId]:base});
  for (const suffix of ['-2','-3']) {
    const routeId=base+suffix;
    const migrated=plan({}, {}, {}, {}, {lines:[{id:'legacy-warhead',productId,quantity:1,routeId}]});
    assert.equal(migrated.products[0].routeId,base);
    assert.deepEqual(migrated.direct,initial.direct);
    assert.deepEqual(plan({[productId]:1},{},{},{[productId]:routeId}).direct,initial.direct);
    assert.throws(()=>plan({},{},{},{},{lines:[{id:'different-entity',productId:'extra-common-a0e-9-rocket-body',quantity:1,routeId}]}),/Ruta/);
  }
});
