import {test} from 'node:test';
import assert from 'node:assert/strict';
import {plan} from '../core.mjs';
import {isFarmMaterial,projectMaterials,packedLiquid,toQuantity,projectConversion,convertProjectMaterial} from '../project-tools.mjs';
test('farm goals include coke and diesel but exclude finished aircraft components',()=>{
 assert.ok(isFarmMaterial('coke'));
 assert.ok(isFarmMaterial('diesel'));
 assert.ok(isFarmMaterial('salvage'));
 assert.equal(isFarmMaterial('smallEngineColonial'),false);
 assert.equal(isFarmMaterial('smallPartsWarden'),false);
 assert.deepEqual(projectMaterials({items:{},target:{salvage:12000}},{missing:{salvage:7000}}),{gather:['salvage'],processed:[]});
});
test('Lance keeps a processed list and acquired A3 lowers underlying costs',()=>{
 const project={items:{lance:1},choices:{}};
 const full=plan(project.items), withStock=plan(project.items,{}, {a3:30});
 const groups=projectMaterials(project,withStock);
 assert.ok(groups.processed.includes('a3')&&groups.processed.includes('scons'));
 assert.ok(groups.gather.includes('salvage')&&groups.gather.includes('components'));
 assert.ok(withStock.missing.sulfur < full.missing.sulfur);
});
test('liquid project entries distinguish exact liters from whole cans',()=>{
 assert.deepEqual(packedLiquid('heavyOil',4218),{per:30,full:140,partial:18,wholeToCarry:141});
 assert.equal(toQuantity('water',6,'canister'),300);
 assert.equal(toQuantity('diesel',2,'canister'),200);
 assert.equal(toQuantity('petrol',25,'native'),25);
 assert.throws(()=>toQuantity('salvage',1,'canister'));
});

test('converting the same 200 salvage into 100 Bmats preserves remaining farming, while external Bmats are extra',()=>{
 const p={items:{ammo120:120},materials:{salvage:200}};
 const before=plan(p.items,{},p.materials).missing.salvage;
 const external=plan(p.items,{}, {...p.materials,bmats:100}).missing.salvage;
 const converted=convertProjectMaterial(p,'bmats',100);
 assert.deepEqual(converted.inputs,{salvage:200});
 assert.equal(converted.output,100);
 assert.deepEqual(p.materials,{bmats:100});
 assert.equal(plan(p.items,{},p.materials).missing.salvage,before);
 assert.equal(external,before-200);
});
test('uses the project recipe, preserves leftovers and leaves state untouched if one input is missing',()=>{
 const p={choices:{cmats:'press-cmats'},materials:{salvage:32,petrol:49}};
 assert.deepEqual(projectConversion(p,'cmats',2).inputs,{salvage:30,petrol:50});
 assert.throws(()=>convertProjectMaterial(p,'cmats',2),/Petrol/);
 assert.deepEqual(p.materials,{salvage:32,petrol:49});
 p.materials.petrol=51;
 assert.equal(convertProjectMaterial(p,'cmats',2).output,6);
 assert.deepEqual(p.materials,{salvage:2,petrol:1,cmats:6});
});
test('conversions respect earlier explicit records and cannot alter other projects or the legacy stock',()=>{
 const p={reserved:{salvage:200,bmats:25}};
 const separate={materials:{salvage:400}};
 assert.throws(()=>convertProjectMaterial(p,'bmats',0),/tandas/);
 assert.throws(()=>projectConversion(p,'rareAlloys'),/no tiene/);
 assert.throws(()=>convertProjectMaterial({...p,done:true},'bmats',1),/terminado/);
 convertProjectMaterial(p,'bmats',50);
 assert.deepEqual(p.materials,{salvage:100,bmats:75});
 assert.deepEqual(separate.materials,{salvage:400});
});
