import test from 'node:test'
import assert from 'node:assert/strict'
import {variantProducts} from '../catalog-variants.mjs'
import {materials} from '../catalog.mjs'

test('variantes de SAS tienen materiales conocidos, fuentes y estación válidas',()=>{
 const groups=new Set(['small-tanks','small-rockets','small-other'])
 const sites=new Set(['Small Assembly Station','Motor Pool','Battery Line','Field Station','Tank Factory','Weapons Platform'])
 const rows=Object.values(variantProducts)
 assert(rows.length>=60)
 for(const row of rows){
  assert(groups.has(row.projectGroup),row.name)
  assert(sites.has(row.site),row.name)
  assert(['colonial','warden','common'].includes(row.faction))
  assert(row.source.startsWith('https://foxhole.wiki.gg/wiki/'))
  assert(row.minutes>0 && row.mw===2)
  assert(Object.entries(row.inputs).every(([k,n])=>Object.hasOwn(materials,k)&&Number.isSafeInteger(n)&&n>0),row.name)
 }
})
test('Spatha y Outlaw requieren el chasis por separado y cuentan solo la mejora',()=>{
 const {spatha,outlaw}=variantProducts
 assert.equal(spatha.faction,'colonial')
 assert.equal(spatha.projectGroup,'small-tanks')
 assert.equal(spatha.baseVehicle,'85K-b “Falchion”')
 assert.deepEqual(spatha.inputs,{pcons:12,a1:10,a4:8})
 assert.equal(outlaw.faction,'warden')
 assert.equal(outlaw.baseVehicle,'Gallagher Brigand Mk. I')
 assert.deepEqual(outlaw.inputs,{pcons:10,a1:10,a4:10})
})
test('rocket artillery se agrupa en Battery Line por facción; chasis solo cuando procede',()=>{
 const all=Object.values(variantProducts).filter(p=>p.projectGroup==='small-rockets')
 assert.equal(all.filter(p=>p.faction==='warden').length,3)
 assert.equal(all.filter(p=>p.faction==='colonial').length,3)
 assert(all.every(p=>p.site==='Battery Line'))
 assert.equal(variantProducts.retiarius.baseVehicle,'R-1 Hauler')
 assert.deepEqual(variantProducts.retiarius.inputs,{pcons:70,a1:10,a3:8})
 assert.equal(variantProducts.hadesNet.baseVehicle,undefined)
 assert.deepEqual(variantProducts.hadesNet.inputs,{pcons:20,a2:15,a4:3})
 assert.equal(variantProducts.waspNest.baseVehicle,undefined)
 assert.equal(variantProducts.skycaller.baseVehicle,'Niska Mk. I Gun Motor Carriage')
})
