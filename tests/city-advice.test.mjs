import test from 'node:test';
import assert from 'node:assert/strict';
import {cityRouteAdvice} from '../city-advice.mjs';
import {products} from '../catalog.mjs';
import {mpfRoute} from '../mpf.mjs';

test('150 mm: a request for two crates cannot get an MPF discount recommendation',()=>{
  assert.equal(cityRouteAdvice('ammo150',10,'town'),null);
  assert.deepEqual(cityRouteAdvice('ammo150',10,'city-mpf'),{route:'factory',reason:'minimum',minimum:3});
  assert.equal(cityRouteAdvice('ammo150',11,'city-mpf'),null);
  assert.deepEqual(cityRouteAdvice('ammo150',15,'town'),
    {route:'mpf',reason:'cheaper',savings:{bmats:72,hemats:36}});
});

test('150 mm: 20 crates compare real orders and only advise changing the selected route',()=>{
  assert.deepEqual(cityRouteAdvice('ammo150',100,'town'),
    {route:'mpf',reason:'cheaper',savings:{bmats:852,hemats:426}});
  assert.equal(cityRouteAdvice('ammo150',100,'city-mpf'),null);
  assert.equal(cityRouteAdvice('ammo150',100,'city-mpf-5'),null);
  assert.equal(cityRouteAdvice('ammo150',100,'large-shell'),null);
  assert.equal(cityRouteAdvice('koronides',24,'city-mpf'),null);
  assert.equal(cityRouteAdvice('ammo150',100,'inexistente'),null);
  assert.equal(cityRouteAdvice('ammo150',0,'town'),null);
  assert.equal(cityRouteAdvice('ammo150',Number.MAX_SAFE_INTEGER,'town'),null);
});

test('advice recalculates across amount and selection, without time or material tradeoff shortcuts',()=>{
  assert.equal(cityRouteAdvice('ammo150',10,'town'),null);
  assert.equal(cityRouteAdvice('ammo150',45,'town')?.savings.bmats,420);
  assert.equal(cityRouteAdvice('ammo150',50,'town')?.savings.bmats,372);
  assert.equal(cityRouteAdvice('ammo150',50,'city-mpf'),null);

  const first={id:'town',name:'Fábrica de ciudad',site:'Factory · Supplies',inputs:{bmats:64,hemats:10},output:5,minutes:1};
  const second=mpfRoute(first,{minutes:10});
  products.cityAdviceSample={name:'Lote de prueba',routes:[first,second]};
  try {
    assert.equal(cityRouteAdvice('cityAdviceSample',15,'town')?.savings.bmats,40);
    second.inputs={bmats:80,hemats:15}; // Factory saves HEmats: MPF offers no savings on Bmats.
    assert.deepEqual(cityRouteAdvice('cityAdviceSample',15,'city-mpf'),
      {route:'factory',reason:'cheaper',savings:{hemats:5}});
    second.inputs={bmats:70,hemats:15}; // Cheaper Bmats, more HEmats: not comparable.
    assert.equal(cityRouteAdvice('cityAdviceSample',15,'town'),null);
    assert.equal(cityRouteAdvice('cityAdviceSample',15,'city-mpf'),null);
    second.inputs={bmats:80,hemats:13}; // Exactly equal.
    assert.equal(cityRouteAdvice('cityAdviceSample',15,'town'),null);
    second.output=6;
    assert.equal(cityRouteAdvice('cityAdviceSample',15,'town'),null);
  } finally {delete products.cityAdviceSample;}
});
