import test from 'node:test'
import assert from 'node:assert/strict'
import {loadDepotLocations,depotLocationsFromMap,depotLocationGroups} from '../depot-locations.mjs'
const marker=(iconType,x,teamId='NONE')=>({iconType,x,y:.25,teamId})
const fixed={mapTextItems:[{x:.25,y:.25,text:'Sableport'}],mapItems:[marker(33,.25,'WARDENS')]}
const dynamic={mapItems:[marker(33,.25,'COLONIALS'),marker(52,.26,'WARDENS'),marker(88,.28),marker(17,.29),marker(33,NaN)]}
const reply=data=>({ok:true,json:async()=>data})
test('real map factions normalize; static sites never get invented live ownership',()=>{
 const rows=depotLocationsFromMap('TheFingersHex',fixed,dynamic)
 assert.equal(rows.length,3)
 const storage=rows.find(x=>x.type==='storage')
 assert.equal(storage.location,'Sableport · Storage Depot · The Fingers')
 assert.equal(storage.faction,'colonial')
 const onlyStatic=depotLocationsFromMap('TheFingersHex',fixed,null)[0]
 assert.equal(storage.id,onlyStatic.id)
 assert.equal(onlyStatic.faction,null)
 assert.equal(rows.find(x=>x.type==='seaport').faction,'warden')
 assert.equal(rows.find(x=>x.type==='aircraft').faction,null)
})
test('all regions load and failures keep good data, flagged partial',async()=>{
 const fetchImpl=async u=>{
  const path=new URL(u).pathname
  if(path.endsWith('/war'))return reply({warNumber:143})
  if(path.endsWith('/maps'))return reply(['TheFingersHex','TerminusHex','HomeRegionW'])
  assert.ok(!path.includes('HomeRegionW'))
  if(path.includes('TerminusHex'))throw new Error('unavailable')
  return reply(path.endsWith('/static')?fixed:dynamic)
 }
 const partial=await loadDepotLocations({fetchImpl});assert.equal(partial.war,'143');assert.equal(partial.partial,true);assert.equal(partial.locations.length,3)
 const complete=await loadDepotLocations({fetchImpl:async u=>u.endsWith('/maps')?reply(['TheFingersHex']):fetchImpl(u)});assert.equal(complete.partial,false)
 assert.deepEqual(await loadDepotLocations({fetchImpl:async()=>{throw new Error('offline')}}),{war:null,partial:true,locations:[]})
})
test('the picker groups installations and adds only enemy/neutral when all is requested',()=>{
 const rows=depotLocationsFromMap('TheFingersHex',fixed,dynamic)
 const allied=depotLocationGroups(rows,'colonial')
 assert.deepEqual(allied.map(x=>x.label),['Storage Depot'])
 assert.equal(allied[0].entries[0].title,'Sableport · The Fingers')
 assert.equal(allied[0].entries[0].ammo,'')
 const all=depotLocationGroups(rows,'colonial',true)
 assert.deepEqual(all.map(x=>x.label),['Seaport','Storage Depot','Aircraft Depot'])
 assert.deepEqual(all.map(x=>x.entries[0].ammo),['Warden','Colonial','Sin facción confirmada'])
 assert.deepEqual(depotLocationGroups(rows,'warden').map(x=>x.label),['Seaport'])
})
