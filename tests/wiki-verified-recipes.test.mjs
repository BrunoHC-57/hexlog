import test from 'node:test';
import assert from 'node:assert/strict';
import {products,materials,recipes} from '../catalog.mjs';
import {plan} from '../core.mjs';
import {incorporateWikiVerifiedRecipes} from '../wiki-verified-recipes.mjs';

test('Weather Station has exact eligible foundation recipe and all three supported ingredients',()=>{
 const p=products['wiki-structure-WeatherStation'];
 assert(p);
 assert(p.source.endsWith('/Weather_Station'));
 assert.equal(p.site,'Large Structure Foundation');
 assert.equal(p.projectVehicle,false);
 assert.equal(p.minutes,1440);
 const calc=plan({'wiki-structure-WeatherStation':1});
 assert.deepEqual(calc.direct,{wikiConstructionParts:1,wikiStructureParts:1,wikiWeatherStationParts:1});
 assert.equal(calc.products[0].minutes,1440);
 for(const id of Object.keys(calc.direct)) {
  assert(calc.steps.some(r=>r.id===id));
  assert.equal(recipes[id].length,1);
 }
 assert.deepEqual(recipes.wikiConstructionParts[0].inputs,{pcons:250,a1:225,a2:225});
 assert.deepEqual(recipes.wikiStructureParts[0].inputs,{pcons:50,a4:40,shielding:15});
 assert.deepEqual(recipes.wikiWeatherStationParts[0].inputs,{pcons:150,a1:150,a2:150});
});
test('existing recipes and default costs are preserved; exact supported vehicle variants are marked',()=>{
 assert.deepEqual(products.siren.inputs,{pcons:40,a1:85,a2:100,a3:55,rareAlloys:4,smallEngineColonial:2,smallPartsColonial:5});
 assert(products.koronides.projectVehicle);
 assert.equal(Object.values(products).filter(p=>p.name.toLocaleLowerCase().includes('koronides')).length,1);
 assert(products.spatha.projectVehicle);
 assert.equal(products.spatha.baseVehicle,'85K-b “Falchion”');
 assert.deepEqual(products.spatha.inputs,{pcons:12,a1:10,a4:8});
 assert(Object.values(products).filter(p=>p.projectVehicle&&p.calcGroup).length>=50);
});
test('rerunning guarded import does not add duplicate products or routes',()=>{
 const next=structuredClone(products);
 incorporateWikiVerifiedRecipes(next,structuredClone(materials),structuredClone(recipes));
 assert.deepEqual(next,products);
});
