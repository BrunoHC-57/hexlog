import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {depotIconFor,depotIconSource,inlineItemName,specificItemIcon,inlineSpecificItemName} from '../depot-icons.mjs';

test('icons are original local assets, including a distinct vehicle crate and resource art',()=>{
 for(const [name,unit,category,expected] of [
  ['Diésel','crate','Resource','diesel'],['Heavy Oil','crate','Resource','heavy-oil'],['Chatarra','unit','Resource','chatarra'],
  ['85K-b “Falchion”','crate','Vehicles','caja-grande'],['85K-b “Falchion”','unit','Vehicles','tanque'],
  ['Daimon eO-1 “Siren”','unit','Vehicles','air-siren'],['AC-b “Trident”','unit','Vehicles','naval-trident'],
  ['Conqueror','unit','Vehicles','naval-conqueror'],['Charon','unit','Vehicles','barco-pequeno'],
  ['R-1 Hauler','unit','Vehicles','camion'],['Bandages','crate','Medical','caja'],
  ['Nombre antiguo','unit','Otros','logistica']
 ]){
  assert.equal(depotIconFor(name,unit,category),expected);
  const src=depotIconSource(expected);
  const bytes=readFileSync(new URL('../'+src.slice(2),import.meta.url));
  assert.ok(bytes.length>100);
 }
 const path=new URL('../depot-icons/',import.meta.url),cache=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
 const files=readdirSync(path);
 assert.equal(files.length,54);
 assert.ok(files.includes("faction-colonial.svg")&&files.includes("faction-warden.svg"));
 assert.ok(files.includes('bunker.svg'));
 for(const file of files){
  assert.ok(cache.includes(`'./depot-icons/${file}'`));
  assert.doesNotMatch(readFileSync(new URL(file,path),'utf8'),/\b(?:href|src)="https?:/i);
 }
});

test('las etiquetas muestran la ilustración a la derecha solo para los recursos y vehículos acordados',()=>{
 for(const [text,item,icon] of [
  ['Carbón','coal','carbon'],['Carbón','Carbón','carbon'],['Heavy Oil','heavyOil','heavy-oil'],
  ['Lance-25 Hasta','Lance-25 “Hasta”','tank-hasta'],['Siren','Daimon eO-1 “Siren”','air-siren'],
  ['Conqueror','Conqueror','naval-conqueror'],['Trident','AC-b “Trident”','naval-trident']
 ]){
  const html=inlineItemName(text,item);
  assert.ok(html.indexOf(text)<html.indexOf('<img'));
  assert.ok(html.includes(depotIconSource(icon)));
  assert.match(html,/alt="" aria-hidden="true"/);
 }
 assert.equal(inlineItemName('Rmats','rmats'),'Rmats');
 assert.equal(inlineItemName('Operación <prueba>',null),'Operación &lt;prueba&gt;');
 assert.match(inlineItemName('Componente <prueba>','components'),/Componente &lt;prueba&gt;/);
});

test('all supported models have individual art by exact identity, with old titles and crates preserved',()=>{
 for (const [label,slug] of [
   ['Conqueror','naval-conqueror'],['Blacksteele','naval-blacksteele'],['Titan','naval-titan'],['Callahan','naval-callahan'],
   ['Poseidon','naval-poseidon'],['Mercy','naval-mercy'],['AC-b Trident','naval-trident'],['Nakki','naval-nakki'],
   ['BMS - Bluefin','naval-bluefin'],['Bowhead','naval-bowhead'],['Tümmler by VAC','naval-tummler'],['BMS Longhook','naval-longhook'],
   ['Dique seco','structure-dry-dock'],['Intelligence Center','structure-intelligence-center'],
   ['SC-3 Aerial Interceptor Array','structure-sc-three'],['Storm Cannon','structure-storm-cannon'],
   ['Underground Fortress','structure-underground-fortress'],['Estación meteorológica','structure-weather-station'],
 ]){
  assert.equal(specificItemIcon(label),slug,label)
  assert.equal(depotIconFor(label,'unit'),slug,label)
  assert.ok(inlineSpecificItemName(label).includes(depotIconSource(slug)))
 }
 assert.equal(specificItemIcon('Storm Cannon Parts'),'')
 assert.equal(specificItemIcon('Radar Bunker (Tier 1)'),'')
 assert.equal(depotIconFor('Conqueror','crate','Vehicles'),'caja-grande')
 assert.equal(specificItemIcon('vehicle:LargeShipDestroyerC'),'naval-conqueror')
 assert.equal(specificItemIcon('AC-b “Trident” · Submarino'),'naval-trident')
 assert.equal(inlineSpecificItemName('<otra cosa>'),'&lt;otra cosa&gt;')
 const bowhead=readFileSync(new URL('../depot-icons/naval-bowhead.svg',import.meta.url),'utf8')
 assert.match(bowhead,/M37 18 Q69 23 107 19/)
 assert.match(bowhead,/M107 36V17/)
})

test('approved materials keep coloured War API silhouettes and unrelated icons keep their SVGs',()=>{
 assert.deepEqual(['chatarra','componentes','azufre','carbon'].map(depotIconSource),[20,21,23,61].map(id=>'./map-icons/'+id+'-color.png'))
 for(const slug of ['faction-warden','faction-colonial','petrol','heavy-oil','caja-grande']){
  assert.equal(depotIconSource(slug),'./depot-icons/'+slug+'.svg')
 }
 assert.equal(depotIconSource('../somewhere'),null)
})
