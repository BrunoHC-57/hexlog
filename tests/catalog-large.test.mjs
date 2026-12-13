import test from 'node:test';
import assert from 'node:assert/strict';
import {largeMaterials, largeProducts, largeRecipes} from '../catalog-large.mjs';
import {materials, products, recipes} from '../catalog.mjs';
import {plan} from '../core.mjs';

test('Dry Dock lists all 1.68 faction items and shared ships once',()=>{
  const boats=Object.values(largeProducts).filter(x=>x.projectGroup==='dry-dock');
  assert.equal(boats.length,12);
  for (const faction of ['warden','colonial','common']) assert.equal(boats.filter(x=>x.faction===faction).length,4);
  assert.deepEqual(largeProducts.trident.inputs,{navalHull:15,navalPlating:15});
  assert.deepEqual(largeProducts.callahan.inputs,{navalHull:20,navalPlating:20,navalTurbine:4});
  assert.equal(largeProducts.bluefin.minutes,480);
  assert.equal(largeProducts.tummler.minutes,240);
});

test('one shippable naval part is one transported load and all naval parts have whole recipes',()=>{
  assert.equal(largeMaterials.navalHull.capacity,1);
  assert.equal(largeMaterials.navalPlating.capacity,1);
  assert.equal(largeMaterials.navalTurbine.capacity,1);
  assert.deepEqual(largeRecipes.navalHull[0].inputs,{pcons:60,a1:2,a2:2,a4:10,rareAlloys:4,shielding:4});
  assert.equal(largeRecipes.navalPlating[0].minutes,5);
  assert.equal(largeRecipes.navalTurbine[0].minutes,720);
});

test('every large product and new recipe references an existing material; every new product calculates',()=>{
  for (const [id,product] of Object.entries(largeProducts)) {
    assert.equal(products[id].name,product.name);
    assert.ok(Object.keys(product.inputs).every(k=>Object.hasOwn(materials,k)));
    assert.ok(Object.keys(plan({[id]:1}).missing).length>0);
  }
  for (const [id,options] of Object.entries(largeRecipes)) {
    assert.deepEqual(recipes[id],options);
    for(const recipe of options) assert.ok(Object.keys(recipe.inputs).every(k=>Object.hasOwn(materials,k)));
  }
});

test('Titan expands recursive dry dock inputs and assemblies in the right order',()=>{
  const result=plan({titan:1});
  assert.equal(result.raw.rareAlloys,160);
  assert.equal(result.steps.find(x=>x.id==='navalTurbine').minutes,2880);
  assert.equal(result.steps.at(-1).minutes,600);
  assert.equal(result.steps.at(-1).id,'titan');
});

test('both factions retain their own heavy aircraft parts and explore alternate rail/tank loads',()=>{
  assert.equal(largeProducts.welkinrive.inputs.largePartsWarden,9);
  assert.equal(largeProducts.tzykalia.inputs.largePartsColonial,9);
  assert.deepEqual(largeProducts.predator.inputs,largeProducts.ares.inputs);
  assert.equal(largeProducts.tempest.inputs.shielding,45);
});
