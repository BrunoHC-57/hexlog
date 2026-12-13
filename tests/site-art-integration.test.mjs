import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync, readdirSync} from 'node:fs'
import {normalizeMarkers} from '../extras.mjs'
import {inlineItemName,depotIconSource,specificItemIcon} from '../depot-icons.mjs'

const read = file => readFileSync(new URL('../'+file,import.meta.url), 'utf8')

test('public map list attaches art only to known resources without changing ownership or location',()=>{
 const markers=normalizeMarkers({mapItems:[
  {iconType:20,x:.25,y:.75,teamId:'COLONIAL'},
  {iconType:40,x:.5,y:.6,teamId:'WARDENS'},
  {iconType:61,x:.1,y:.3,teamId:'NONE'},
  {iconType:62,x:.9,y:.6,teamId:'NONE'},
  {iconType:18,x:.8,y:.6,teamId:'COLONIAL'},
  {iconType:21,x:3,y:.1,teamId:'NONE'},
 ]},[{x:.24,y:.76,text:'Puerto de prueba'}])
 assert.equal(markers.length,5)
 assert.deepEqual(markers.map(m=>m.icon),['chatarra','extractor-components','carbon','petrol','barco-pequeno'])
 assert.deepEqual(markers[0],{x:.25,y:.75,name:'Campo de chatarra',group:'resource',icon:'chatarra',iconType:20,team:'Colonial',near:'Puerto de prueba'})
 assert.equal(markers[1].team,'Warden')
})

test('inline names reuse known transport icons but do not attach misleading icons to unknown labels',()=>{
 assert.match(inlineItemName('R-1 Hauler','R-1 Hauler'),/camion\.svg/)
 assert.match(inlineItemName('Charon','Charon'),/barco-pequeno\.svg/)
 assert.match(inlineItemName('Dry Dock','Dry Dock'),/structure-dry-dock\.svg/)
 assert.equal(inlineItemName('<astillero genérico>','Astillero'),'&lt;astillero genérico&gt;')
})

test('versioned application imports and styles are present in the offline cache manifest',()=>{
 const dist = new URL('../',import.meta.url)
 const sw=read('sw.js')
 for (const name of readdirSync(dist).filter(f=>f.endsWith('.mjs')||f==='index.html')){
   for(const [url] of read(name).matchAll(/\.\/[\w-]+\.(?:mjs|css)\?v=[\d.]+/g)){
     assert.ok(sw.includes(`'${url}'`),`${name} references uncached ${url}`)
   }
 }
})

test('all six approved structures resolve to local vector artwork and are cached',()=>{
 const structures={'FacilityVehicleFactory3':'dry-dock','IntelCenter':'intelligence-center','FortLargeRadar':'sc-three','LRArtillery':'storm-cannon','FortGarrisonStation':'underground-fortress','WeatherStation':'weather-station'};
 for(const [id,slug] of Object.entries(structures)){
  const icon=specificItemIcon('structure:'+id);
  assert.equal(icon,'structure-'+slug);
  const src=depotIconSource(icon);
  assert.equal(src,'./depot-icons/structure-'+slug+'.svg');
  const asset=readFileSync(new URL('../'+src.slice(2),import.meta.url),'utf8');
  assert.match(asset,/^<svg /);
  assert.doesNotMatch(asset,/<image|base64/);
  assert.ok(read('sw.js').includes("'"+src+"'"));
 }
});
