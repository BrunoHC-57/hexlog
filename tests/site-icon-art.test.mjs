import {test} from 'node:test'
import assert from 'node:assert/strict'
import {depotMapIconId,inlineSiteName,siteMapIconId,siteArtCredits} from '../site-icon-art.mjs'
import {filterVehicleGroups} from '../vehicle-picker.mjs'

test('official symbols are reused only for matching installations',()=>{
 for(const [name,id] of [['Garage',12],['Factory · Small Arms',34],['Mass Production Factory · Vehicles',51],['Refinería de ciudad',17],['Shipyard',18],['Seaport',52],['Aircraft Depot',88],['Aircraft Factory',89]]){
  assert.equal(siteMapIconId(name),id)
  assert.ok(inlineSiteName(name).includes(`./map-icons/${id}.png`))
 }
 for(const name of ['Aircraft Maintenance Factory · Strategic Maintenance Hangar','Aircraft Hangar','Oil Refinery','Coal Refinery','Dry Dock','Materials Factory','Tank Factory','Large Shell Factory','Ammunition Factory']){
  assert.equal(siteMapIconId(name),null)
  assert.doesNotMatch(inlineSiteName(name),/map-icons/)
 }
 assert.match(inlineSiteName('Dry Dock'),/structure-dry-dock\.svg/)
 assert.match(inlineSiteName('<Puerto>','Seaport'),/&lt;Puerto&gt;.*map-icons\/52\.png/)
 assert.match(siteArtCredits(),/CC BY-NC 4.0/)
})
test('real depot types stay distinct and map paths are allowlisted through the picker',()=>{
 assert.deepEqual(['storage','seaport','aircraft','unknown'].map(depotMapIconId),[33,52,88,null])
 const entries=[{key:'a',title:'Puerto',mapIconId:52},{key:'b',title:'Reserva',mapIconId:'52'},{key:'c',title:'Aeronave',icon:'avion',mapIconId:97}]
 const values=filterVehicleGroups([{label:'Ejemplo',entries}])[0].entries
 assert.equal(values[0].mapIconId,52)
 assert.equal(values[1].mapIconId,undefined)
 assert.equal(values[2].mapIconId,undefined)
 assert.equal(values[2].icon,'avion')
})
test('the credits link to the wiki to view inventory artwork rather than embedding images',()=>{
 assert.match(siteArtCredits(),/href="https:\/\/foxhole\.wiki\.gg\/wiki\/Icons"/)
 assert.doesNotMatch(siteArtCredits(),/<img/)
})
