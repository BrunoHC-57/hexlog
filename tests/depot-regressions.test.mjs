import test from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const here=resolve(process.env.HEXLOG_ROOT||process.cwd());
const depots=await import(pathToFileURL(resolve(here,'depots.mjs')));
const {initial,validate}=await import(pathToFileURL(resolve(here,'state.mjs')));
const {depotLocationsFromMap}=await import(pathToFileURL(resolve(here,'depot-locations.mjs')));
const {collectDepots,stockpileItemOptions,createDepotPile,addDepotItem,renderDepots,refreshDepotCodeBoxes}=depots;
const opts=s=>({war:s.war,faction:s.faction,stockpile:'Junk',visibility:'private'});
test('filtrar por artículo conserva el tipo de una reserva anterior que fue identificada',()=>{
 const s=initial(), data={...opts(s),location:'Legacy',depotType:'seaport'};
 s.depotPiles=[data];
 s.depots=[{...data,depotType:undefined,id:'old',item:'Charon',quantity:1,unit:'unit'}];
 const p=collectDepots(s.depots,s,'charon')[0].stockpiles[0];
 assert.equal(p.depotType,'seaport');
 assert.ok(stockpileItemOptions(p).some(r=>r.name.includes('Charon')));
});
test('la caja se busca por el título visible sin convertir ni devolver el tanque suelto',()=>{
 const s=initial(), p=createDepotPile(s,{...opts(s),location:'QA',depotType:'storage'});
 const twins=stockpileItemOptions(p).filter(x=>x.name.includes('Falchion'));
 for(const x of twins)addDepotItem(s,p,{id:x.fixedFormat,item:x.name,quantity:1,unit:x.fixedFormat});
 for(const query of [twins[0].title,'Caja de Falchion']){
  const units=collectDepots(s.depots,s,query).flatMap(loc=>loc.stockpiles.flatMap(p=>p.entries)).map(e=>e.unit);
  assert.deepEqual(units,['crate']);
 }
 assert.equal(collectDepots(s.depots,s,'Falchion')[0].stockpiles[0].entries.length,2);
});
