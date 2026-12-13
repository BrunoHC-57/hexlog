import test from 'node:test'
import assert from 'node:assert/strict'
import {diaryVehicleGroups,diaryEntryName} from '../diary-picker.mjs'
import {filterVehicleGroups} from '../vehicle-picker.mjs'
const groups = diaryVehicleGroups('colonial')
const search = query => filterVehicleGroups(groups,query).flatMap(g=>g.entries)
const sections = groups => [...new Set(groups.map(g=>g.section))]
const matches = (groups,query) => filterVehicleGroups(groups,query).flatMap(g=>g.entries)
test('construction starts with active faction, then common, then the rival; station priority applies within each',()=>{
 assert.deepEqual(sections(groups),['Colonial','Común','Warden','Estructuras'])
 assert.deepEqual(sections(diaryVehicleGroups('warden','built')),['Warden','Común','Colonial','Estructuras'])
 const labels=groups.filter(g=>g.section==='Colonial').map(g=>g.label)
 assert.deepEqual(labels.slice(0,4),['Dry Dock · Barcos grandes','Heavy Tank Assembly · Tanques','Aircraft Assembly · Aviones','Train Assembly · Trenes avanzados'])
 assert.ok(labels.indexOf('Tank Factory')>3)
 const groupOf = query => filterVehicleGroups(groups,query).map(g=>g.label)
 assert.deepEqual(groupOf('Conqueror'),[labels[0]])
 assert.deepEqual(groupOf('Blacksteele'),[labels[0]])
 assert.deepEqual(groupOf('Siren'),[labels[2]])
 assert.deepEqual(groupOf('Spatha'),['Tank Factory'])
 assert.ok(groupOf('Silverhand').includes('Garaje · Tanques y blindados'))
 const keys=groups.flatMap(g=>g.entries.map(e=>e.key))
 assert.equal(keys.length,new Set(keys).size)
 assert.deepEqual(new Set(diaryVehicleGroups('warden').flatMap(g=>g.entries.map(e=>e.key))),new Set(keys))
})
test('losses start with the rival and omit only faction-locked models in the own-faction block',()=>{
 const colonial=diaryVehicleGroups('colonial','destroyed')
 const warden=diaryVehicleGroups('warden','destroyed')
 assert.deepEqual(sections(colonial),['Warden','Común','Colonial · Capturables','Estructuras'])
 assert.deepEqual(sections(warden),['Colonial','Común','Warden · Capturables','Estructuras'])
 assert.equal(colonial[0].label,'Dry Dock · Barcos grandes')
 assert.equal(warden[0].label,'Dry Dock · Barcos grandes')
 assert.equal(matches(colonial,'Conqueror').length,0)
 assert.equal(matches(warden,'Conqueror').length,1)
 assert.equal(matches(colonial,'Blacksteele').length,1)
 assert.equal(matches(warden,'Blacksteele').length,0)
 assert.equal(matches(colonial,'Siren').length,0)
 assert.equal(matches(warden,'Siren').length,1)
 for(const g of [colonial,warden]) for(const q of ['Daedalus','Spatha','Warden Silverhand','Bluefin']) assert.ok(matches(g,q).length,q)
})
test('English and Spanish searches find the same model without changing its display or name',()=>{
 const [en] = search('torpedo bomber siren')
 const [es] = search('avion torpedero siren')
 assert.ok(en?.key)
 assert.deepEqual(en,es)
 assert.match(es.title,/Siren.*Torpedero/)
 assert.match(diaryEntryName({vehicleKey:es.key,groups}),/Siren/)
 assert.equal(diaryEntryName({vehicleKey:es.key,groups}).includes('Torpedero'),false)
 assert.deepEqual(search('submarine trident'),search('submarino trident'))
 assert.ok(search('submarine trident').length)
 assert.equal(search('Thunderbolt').length,1)
})
test('manual names stay available and the form does not assume a default catalog selection',()=>{
 assert.equal(diaryEntryName({groups}), '')
 assert.equal(diaryEntryName({groups,vehicleKey:'invalid',customName:'Prueba'}),'')
 assert.equal(diaryEntryName({groups,manual:true,customName:'  Convoy de prueba  '}),'Convoy de prueba')
 assert.equal(diaryEntryName({groups,manual:true,customName:'x'.repeat(81)}),'')
})

test('destruction and construction both include finished bunkers and strategic targets, not the parts',()=>{
 for (const mode of ['destroyed','partisan-destroyed','built']) {
   const g=diaryVehicleGroups('colonial',mode)
   for (const q of ['Storm Cannon','Weather Station','Intelligence Center','SC-3','Underground Fortress','Dique seco']) {
     assert.ok(matches(g,q).some(e=>e.icon?.startsWith('structure-')),q)
   }
   assert.equal(matches(g,'Storm Cannon Parts').length,0)
   assert.ok(!g.flatMap(group=>group.entries).some(e=>e.key.startsWith('structure:FortRadarT')))
   assert.ok(!g.some(group=>group.label==='Radares de búnker'))
 }
})
test('Partisano theft excludes immovable and faction-locked entries but keeps capturable vehicles',()=>{
 const g=diaryVehicleGroups('colonial','stolen')
 assert.deepEqual(sections(g),['Warden','Común','Colonial'])
 for(const q of ['Dry Dock','Storm Cannon','Blacksteele','Bluefin','Siren','Harbinger']) assert.equal(matches(g,q).length,0,q)
 for(const q of ['Silverhand','Spatha','Daedalus']) assert.ok(matches(g,q).length,q)
})
