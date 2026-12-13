import {test} from 'node:test';
import assert from 'node:assert/strict';
import {operationGroups,makeOperation,operationPlan,operationQuantity,batchPacks} from '../calculator.mjs';
import {plan} from '../core.mjs';
test('un palé de 120 mm cambia la receta, la fábrica y los tiempos según la ruta',()=>{
 const p=batchPacks('ammo120').find(x=>x.name==='Palé');
 const quantity=operationQuantity('1',p.size);assert.equal(quantity,120);
 const city=plan({ammo120:quantity},{},{},{ammo120:'town'});
 const fac=plan({ammo120:quantity},{},{},{ammo120:'large-shell'});
 assert.deepEqual(city.direct,{bmats:2880,hemats:240});
 assert.deepEqual(fac.direct,{cmats:240,hemats:240});
 assert.equal(city.products[0].batches,24);assert.equal(fac.products[0].batches,120);
 assert.notEqual(city.products[0].minutes,fac.products[0].minutes);
});
test('una misma operación puede usar la ciudad para uniformes y la facility para proyectiles',()=>{
 const m=makeOperation();
 m.items={ammo120:120,logTankColonial:150,logBmats:500};
 m.production={ammo120:'large-shell',logTankColonial:'city-factory'};
 const result=operationPlan(m);
 assert.equal(result.direct.bmats,1000);
 assert.equal(result.direct.salvage,1000);
 assert.equal(result.direct.cmats,240);
 assert.equal(result.products.find(x=>x.id==='logTankColonial').site,'Factory · Uniforms');
 assert.equal(result.products.find(x=>x.id==='logBmats').minutes,4);
 assert.equal(result.raw.salvage,5400);
 assert.deepEqual(makeOperation().items,{});
});
test('el selector de operación reúne suministros y clases de vehículo sin mezclar bandos',()=>{
 const names=operationGroups('colonial').flatMap(g=>g.entries.map(([id])=>id));
 for(const k of ['ammo150','logTankColonial','logBmats','lance','siren'])assert.ok(names.includes(k));
 assert.ok(!names.includes('logTankWarden'));
 assert.equal(new Set(names).size,names.length);
 assert.throws(()=>operationQuantity('0'));
});
test('las siete categorías de ciudad aparecen en orden, y la artillería de cada facción en su grupo',()=>{
 const expected=['Small Arms','Heavy Arms','Heavy Ammunition','Utility','Medical','Resources','Uniforms'];
 for(const [faction,gun] of [['colonial','koronides'],['warden','waspNest']]){
  const groups=operationGroups(faction);
  assert.deepEqual(groups.slice(0,7).map(g=>g.label),expected);
  assert(groups[7].entries.some(([id])=>id===gun));
  assert.equal(groups.flatMap(g=>g.entries).filter(([id])=>id===gun).length,1);
 }
});
test('el total arranca en Ya procesado y MPF calcula lotes sin afectar la receta normal',()=>{
 const m=makeOperation();
 assert.equal(m.tab,'direct');
 m.items={ammo150:50};m.production={ammo150:'city-mpf'};
 const r=operationPlan(m);
 assert.equal(r.products[0].produced,50);
 assert.deepEqual(r.products[0].orders.map(x=>[x.count,x.crates]),[[1,7],[1,3]]);
 assert.deepEqual(r.direct,{bmats:828,hemats:414});
 m.production.ammo150='large-shell';
 assert.deepEqual(operationPlan(m).direct,{cmats:150,hemats:600});
});

test('la otra facción permite calcular pero no guardar la lista como proyecto',async()=>{
 const {renderOperation,addOperationLine}=await import('../calculator.mjs');
 const model=makeOperation();
 addOperationLine(model,'ammo150',25);
 for(const readOnly of [true,false]){
  const root={};
  renderOperation(root,model,{factionName:'Warden',readOnly,renderBag:()=>''});
  assert.match(root.innerHTML,/data-action="calc-add"/);
  assert.match(root.innerHTML,/Total de la operación/);
  assert.equal(root.innerHTML.includes('data-action="save-project"'),!readOnly);
  assert.equal(root.innerHTML.includes('Sin guardar como proyecto'),readOnly);
 }
});
