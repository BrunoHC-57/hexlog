import assert from 'node:assert/strict';
import test from 'node:test';
import {depotCatalogueFor as catalogue,depotStorageFormats as formats} from '../depot-catalog.mjs';

test('loose ammunition and raw materials are not storage stockpile formats',()=>{
  for(const type of ['storage','seaport','aircraft']){
    assert.deepEqual(formats('120 mm',type),['crate']);
    assert.deepEqual(formats('Salvage',type),[]);
    assert.deepEqual(formats('Components',type),[]);
    assert.deepEqual(formats('Bmats',type),['crate']);
    assert.deepEqual(formats('Conqueror',type),[]);
    assert.deepEqual(formats('Lance-36',type),[]);
    assert.deepEqual(formats('Black Bolt',type),[]);
  }
  assert.deepEqual(formats('provably-not-an-item'),[]);
  assert.deepEqual(formats('120mm','invented-site'),[]);
});

test('a vehicle needs verified MPF support to be stored as a crate',()=>{
  assert.deepEqual(formats('Spatha'),['unit']);
  assert.deepEqual(formats('85K-a “Spatha”','seaport'),['unit']);
  assert.deepEqual(formats('Falchion','aircraft'),['crate','unit']);
  assert.deepEqual(formats('extra-colonial-85k-b-falchion'),['crate','unit']);
  assert.deepEqual(formats('AB-8 “Acheron”'),['crate','unit']); // amphibious tracked land vehicle
  assert.deepEqual(formats('Charon','seaport'),['crate','unit']);
  assert.deepEqual(formats('Charon','storage'),[]);
  assert.deepEqual(formats('Charon','aircraft'),[]);
  assert.deepEqual(formats('Hodari','seaport'),['crate','unit']);
  assert.deepEqual(formats('Interceptor PA-12','seaport'),[]); // Landing Ship
});

test('aircraft airframes and small parts follow separate storage rules',()=>{
  assert.deepEqual(formats('Siren'),[]);
  assert.deepEqual(formats('Siren','seaport'),[]);
  assert.deepEqual(formats('Siren','aircraft'),['crate','unit']);
  assert.deepEqual(formats('Daedalus','aircraft'),['unit']);
  assert.deepEqual(formats('Colonial Aircraft Engine (Small)','seaport'),['crate']);
  assert.deepEqual(formats('Colonial Aircraft Engine (Small)','aircraft'),['crate','unit']);
  assert.deepEqual(formats('Colonial Aircraft Engine (Large)','aircraft'),[]);
});

test('catalogue and add-item validation share the same compatibility rules',()=>{
  for(const type of ['storage','seaport','aircraft']){
    const rows=catalogue(type);
    assert(rows.length>200);
    assert.equal(new Set(rows.map(r=>r.name)).size,rows.length);
    assert(rows.every(({name,category,title,formats:allowed})=>
      name&&title&&category&&allowed.join()===formats(name,type).join()));
  }
  const port=catalogue('seaport',name=>name==='120mm'?'Ammunition':'Otros');
  assert.equal(port.find(r=>r.name==='120mm')?.category,'Ammunition');
  assert.equal(port.find(r=>r.name.includes('Charon'))?.category,'Vehicles');
});
