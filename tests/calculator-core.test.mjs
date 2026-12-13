import test from 'node:test';
import assert from 'node:assert/strict';
import {plan,productRoute} from '../core.mjs';
import {products} from '../catalog.mjs';

const routeA={id:'factory',name:'Fábrica',site:'Refinería',inputs:{pcons:2,salvage:9},output:20,minutes:3,mw:4};
const routeB={id:'mpf',name:'MPF',site:'Mass Production Factory',inputs:{pcons:3,salvage:4},output:60,minutes:6};
function withFixture(run) {
  products.fixtureRounds={name:'Lote de prueba',source:'https://example.com',unit:'proyectiles',routes:[routeA,routeB]};
  products.fixtureExtra={name:'Pedido de prueba',site:'Fábrica',minutes:1,inputs:{pcons:1,salvage:3}};
  try {return run();}
  finally {delete products.fixtureRounds;delete products.fixtureExtra;}
}

test('rounds requested manufactured units to order sizes and exposes per-product and total inputs',()=>withFixture(()=>{
  const results=plan({fixtureRounds:21});
  assert.deepEqual(results.direct,{pcons:4,salvage:18});
  const data=results.products[0];
  assert.equal(data.requested,21);
  assert.equal(data.produced,40);
  assert.equal(data.extra,19);
  assert.equal(data.batches,2);
  assert.equal(data.output,20);
  assert.equal(data.unit,'proyectiles');
  assert.equal(data.minutes,6);
  assert.equal(data.mw,4);
  assert.deepEqual(data.inputs,{pcons:4,salvage:18});
  assert.deepEqual(data.batchInputs,routeA.inputs);
  const item=results.steps.find(x=>x.kind==='product');
  assert.equal(item.quantity,40);
  assert.equal(item.needed,21);
  assert.equal(item.minutes,6);
}));

test('switches order site and batch size without splitting shared intermediates',()=>withFixture(()=>{
  const selections={fixtureRounds:'mpf'};
  const result=plan({fixtureRounds:25,fixtureExtra:1},{},{pcons:1},selections);
  assert.deepEqual(result.direct,{pcons:4,salvage:7});
  assert.deepEqual(result.products.map(({routeId,site,requested,produced,minutes})=>({routeId,site,requested,produced,minutes})),[
    {routeId:'mpf',site:'Mass Production Factory',requested:25,produced:60,minutes:6},
    {routeId:'default',site:'Fábrica',requested:1,produced:1,minutes:1}
  ]);
  assert.equal(result.steps.find(x=>x.id==='pcons').batches,1);
  assert.equal(result.missing.components,55);
  // From scratch without any intermediates, 4 total Pcons require two batches.
  assert.equal(result.raw.components,110);
  assert.equal(result.used.pcons,1);
  // Raw demand still includes direct salvage and its use by both orders.
  assert.equal(result.raw.salvage,67);
}));

test('empty route lists, wrong names and invalid batch metadata are rejected',()=>withFixture(()=>{
  assert.throws(()=>plan({fixtureRounds:3},{},{},{fixtureRounds:'wrong'}),/desconocida/);
  assert.throws(()=>plan({fixtureRounds:3},{},{},{fixtureRounds:0}),/no válida/);
  assert.throws(()=>plan({fixtureRounds:3},{},{},{doesNotExist:'mpf'}),/desconocido/);
  assert.throws(()=>productRoute('fixtureExtra','mpf'),/desconocida/);
  assert.notStrictEqual(productRoute('fixtureRounds').inputs,routeA.inputs);
  products.fixtureRounds.routes=[];
  assert.throws(()=>productRoute('fixtureRounds'),/no tiene/);
  products.fixtureRounds.routes=[{...routeA,output:0}];
  assert.throws(()=>productRoute('fixtureRounds'),/no produce/);
  products.fixtureRounds.routes=[{...routeA,minutes:-1}];
  assert.throws(()=>productRoute('fixtureRounds'),/Tiempo/);
}));

test('legacy units and decoded legacy default remain backwards-compatible',()=>withFixture(()=>{
  assert.equal(productRoute('siren').output,1);
  assert.equal(productRoute('siren','default').site,'Aircraft Assembly');
  assert.equal(plan({siren:2}).products[0].batches,2);
  assert.equal(plan({siren:2}).products[0].produced,2);
  assert.equal(plan({siren:2}).products[0].minutes,120);
  assert.deepEqual(plan({siren:1,tenta:2}).raw,{salvage:12765,components:8415,sulfur:3740,coal:7200,petrol:5000,heavyOil:4218,rareAlloys:4});
  products.fixtureExtra.output=3;
  assert.equal(plan({fixtureExtra:7}).products[0].produced,9);
  products.fixtureExtra.output='not valid';
  assert.equal(productRoute('fixtureExtra').output,1);
}));
