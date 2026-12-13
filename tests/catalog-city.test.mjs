import test from 'node:test'
import assert from 'node:assert/strict'
import {cityProducts,cityExisting,mergeCityProducts} from '../catalog-city.mjs'
import {materials} from '../catalog.mjs'
import {mpfOrderCost} from '../mpf.mjs'

test('city Factory catalog: complete verified snapshot and routes',()=>{
 const all={...cityProducts,...cityExisting};
 assert.equal(Object.keys(all).length,135);
 assert.equal(Object.keys(cityExisting).length,22);
 assert.equal(Object.values(all).filter(p=>p.routes.some(r=>r.mpf)).length,103);
 assert.equal(Object.values(all).filter(p=>p.faction==='warden').length,38);
 assert.equal(Object.values(all).filter(p=>p.faction==='colonial').length,35);
 assert(Object.values(all).every(p=>p.routes.every(r=>Object.keys(r.inputs).every(k=>Object.hasOwn(materials,k)))));
 assert.deepEqual(cityProducts.cityDuskCeIII.routes[0].inputs,{rmats:15});
 assert.equal(cityExisting.ammo120.routes[1].minutes,550/60);
 assert.deepEqual(mpfOrderCost(cityExisting.ammo120.routes[1].inputs,3),{bmats:288,hemats:24});
 assert.equal(cityExisting.logGasMask.routes.length,1);
});

test('legacy compatibility preserves labels, route IDs, packages, and alternate facility recipes',()=>{
 const original={
   ammo120:{name:'120 mm',packs:[{name:'Caja',size:5},{name:'Palé',size:120}],
     routes:[{id:'town',name:'Ciudad',site:'Factory · Heavy Ammunition',inputs:{bmats:120,hemats:10},output:5,minutes:55/60},
       {id:'large-shell',name:'Facility',site:'Ammunition Factory · Large Shell Factory',inputs:{cmats:2,hemats:2},output:1,minutes:25/60}]},
   spatha:{name:'Spatha'},
 };
 const augmented=mergeCityProducts(original);
 assert.equal(augmented.ammo120.name,'120 mm');
 assert.equal(augmented.ammo120.packs[1].name,'Palé');
 assert.equal(augmented.ammo120.routes[0].id,'town');
 assert.equal(augmented.ammo120.routes[1],original.ammo120.routes[1]);
 assert.equal(augmented.ammo120.routes[2].id,'city-mpf');
 assert.equal(augmented.spatha,original.spatha);
 assert(!Object.values(augmented).some(p=>p.name==='120mm'));
});
