import {vehiclePortraits,portraitSource} from './vehicle-art.mjs?v=0.1.86';
import {mapDisplayIconPath} from './map-icon-art.mjs?v=0.1.56';
import {wikiEntityIndex,wikiEntityMetadata} from './wiki-entity-labels.mjs';

const key=text=>String(text??'').normalize('NFD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');
const resources=new Map([
 ['salvage','chatarra'],['chatarra','chatarra'],
 ['components','componentes'],['componentes','componentes'],
 ['sulfur','azufre'],['azufre','azufre'],
 ['coal','carbon'],['carbon','carbon'],
 ['raremetal','metal-raro'],['metalraro','metal-raro'],
 ['petrol','petrol'],['diesel','diesel'],['heavyoil','heavy-oil'],
 ['water','agua'],['agua','agua'],
]);
const smallShips=new Set(['Barge','Freighter','Gunboat','Gunship','Light Boat','Light Freighter','Mine Boat','Motorboat','Siege Boat','Landing Ship']);
const largeShips=new Set(['Aircraft Carrier','Base Ship','Battleship','Destroyer','Light Frigate','Liquid Transport Ship','Resource Ship','Storage Ship']);
const vehiclesByName=new Map(), vehicleAliases=new Map();
for(const e of Object.values(wikiEntityIndex)){
 if(e.kind!=='vehicle')continue;
 vehiclesByName.set(key(e.name),e);
 for(const label of [e.displayName,...e.aliases,e.name.match(/“([^”]+)”/)?.[1]]){
  const alias=key(label);
  if(alias)vehicleAliases.set(alias,vehicleAliases.has(alias)&&vehicleAliases.get(alias)!==e?null:e);
 }
}
// Artwork is linked to an exact catalog entity, never inferred from a broad class name.
const dedicated = [
 ['vehicle:LargeShipDestroyerC','naval-conqueror'],
 ['vehicle:LargeShipDestroyerW','naval-blacksteele','Blacksteel'],
 ['vehicle:LargeShipBattleshipC','naval-titan'],
 ['vehicle:LargeShipBattleshipW','naval-callahan','Callaghan'],
 ['vehicle:LargeShipAircraftC','naval-poseidon'],
 ['vehicle:LargeShipBattleshipAircraftW','naval-mercy'],
 ['vehicle:LargeShipSubmarineC','naval-trident','Trident'],
 ['vehicle:LargeShipSubmarineW','naval-nakki','Naki'],
 ['vehicle:LargeShipStorageShip','naval-bluefin','Bluefin'],
 ['vehicle:LargeShipResourceShip','naval-bowhead','Bowhead'],
 ['vehicle:LargeShipLiquidShip','naval-tummler','Tummler'],
 ['vehicle:LargeShipBaseShip','naval-longhook','Longhook'],
 ['structure:FacilityVehicleFactory3','structure-dry-dock','Dique seco'],
 ['structure:IntelCenter','structure-intelligence-center','Centro de inteligencia'],
 ['structure:FortLargeRadar','structure-sc-three','SC-3 Aerial Interceptor','SC-3','Radar aéreo'],
 ['structure:LRArtillery','structure-storm-cannon','Cañón de tormenta'],
 ['structure:FortGarrisonStation','structure-underground-fortress','Fortaleza subterránea'],
 ['structure:WeatherStation','structure-weather-station','Estación meteorológica'],
];
const specificByLabel=new Map();
for(const [id,icon,...extra] of [...Object.entries(vehiclePortraits),...dedicated]){
 const entity=wikiEntityIndex[id];
 if(!entity)continue;
 for(const label of [id,entity.name,entity.displayName,...entity.aliases,...extra]){
  if(key(label)) specificByLabel.set(key(label),icon);
 }
}
export function specificItemIcon(item){
 const name=String(item??'');
 return specificByLabel.get(key(name))??specificByLabel.get(key(name.split(' · ',1)[0]))??'';
}
export function depotIconFor(item,unit,category){
 const k=key(item);
 const vehicle=vehiclesByName.get(k)??vehicleAliases.get(k)??wikiEntityMetadata(item,{name:item,kind:'vehicle'});
 if(unit==='crate'&&(vehicle||category==='Vehicles'))return 'caja-grande';
 const resource=resources.get(k);
 if(resource)return resource;
 if(unit==='crate')return 'caja';
 const artwork=specificItemIcon(item)||specificItemIcon(vehicle?.id);
 if(artwork)return artwork;
 const type=vehicle?.type??'';
 if(/Submarine$/.test(type))return 'submarino';
 if(/Aircraft$/.test(type))return 'avion';
 if(largeShips.has(type))return 'barco-grande';
 if(smallShips.has(type))return 'barco-pequeno';
 if(/Tank$|Tankette$|Armoured Car$/.test(type)&&type!=='Fuel Tanker')return 'tanque';
 if(/Truck|Utility Vehicle|Tanker|Ambulance|Construction Vehicle|Fire Engine|Harvester|Transport Bus|Trailer|Crane/.test(type))return 'camion';
 return 'logistica';
}

// Approved cartographic substitutes. Inventory artwork outside War API is not embedded.
const approvedMapArt = new Map([
 ['chatarra',20],['componentes',21],['azufre',23],['carbon',61],
]);
const approvedStructureArt = new Set(dedicated.filter(([id])=>id.startsWith('structure:')).map(([,icon])=>icon));
export function depotIconSource(icon){
 if(approvedStructureArt.has(icon))return `./structure-art/${icon}.webp?v=0.1.87`;
 const portrait=portraitSource(icon);
 if(portrait)return portrait;
 const original=mapDisplayIconPath(approvedMapArt.get(icon));
 if(original)return original;
 return typeof icon==='string'&&/^[a-z]+(?:-[a-z]+)*$/.test(icon)?`./depot-icons/${icon}.svg`:null;
}

const inlineIcons=new Set([...resources.values(),'camion','tanque','avion','barco-pequeno','barco-grande','submarino',...specificByLabel.values()]);
const escapeHtml=text=>String(text??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function inlineItemName(text,item){
 const icon=item?depotIconFor(item,'unit'):'';
 return iconLabel(text,inlineIcons.has(icon)?icon:'');
}
export function inlineSpecificItemName(text,item=text){
 return iconLabel(text,specificItemIcon(item));
}
function iconLabel(text,icon){
 const name=escapeHtml(text);
 if(!icon)return name;
 return `<span class="item-name-icon"><span>${name}</span><img src="${depotIconSource(icon)}" alt="" aria-hidden="true" width="22" height="22" loading="lazy" decoding="async"></span>`;
}
