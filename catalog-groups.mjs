import {materials,products} from './catalog.mjs';
import {wikiEntityMetadata} from './wiki-entity-labels.mjs';

export const fabricationOrder=Object.freeze([
 ['dry-dock','Dry Dock · Barcos'],
 ['large-tanks','Heavy Tank Assembly · Tanques'],
 ['large-aircraft','Aircraft Assembly · Aviones'],
 ['train-upgrade','Train Assembly · Trenes avanzados'],
 ['large-trains','Large Assembly Station · Trenes de base'],
 ['large-rockets','Large Assembly Station · Artillería de cohetes'],
 ['large-other','Large Assembly Station · Otros'],
 ['small-tank-factory','Tank Factory'],
 ['small-battery-line','Battery Line'],
 ['small-field-station','Field Station'],
 ['small-weapons-platform','Weapons Platform'],
 ['small-motor-pool','Motor Pool'],
 ['small-base','Small Assembly Station · Base'],
 ['shipyard','Astillero · Embarcaciones pequeñas'],
 ['other','Garaje y otros equipos']
]);
const smallStationGroups=Object.freeze({
 'Tank Factory':'small-tank-factory',
 'Battery Line':'small-battery-line',
 'Field Station':'small-field-station',
 'Weapons Platform':'small-weapons-platform',
 'Motor Pool':'small-motor-pool',
 'Small Assembly Station':'small-base'
});
const keyed=Object.freeze({
 siren:'large-aircraft',myrmidon:'large-aircraft',blindSilver:'large-aircraft',manowar:'large-aircraft',harbinger:'large-aircraft',pegasus:'large-aircraft',
 lance:'large-tanks',flood:'large-tanks',blackbolt:'large-trains',longrider:'large-trains',rockhold:'large-trains'
});
const collation=new Intl.Collator('es',{numeric:true,sensitivity:'base'});
const groupKeys=new Set(fabricationOrder.map(([id])=>id));
export function projectPickerEligible(id,p){
 return !p.calcGroup||p.projectVehicle===true||
  (['extra','artillery'].includes(p.calcGroup)&&wikiEntityMetadata(id,p)?.kind==='vehicle');
}
function projectFallback(p){
 const segments=p.site?.split(' · ')||[], [station,upgrade]=segments;
 if(station==='Shipyard'||station==='Astillero')return 'shipyard';
 if(station==='Dry Dock')return 'dry-dock';
 if(station==='Large Assembly Station')return upgrade==='Train Assembly'?'train-upgrade':
  upgrade==='Aircraft Assembly'?'large-aircraft':upgrade==='Heavy Tank Assembly'?'large-tanks':'large-other';
 if(station==='Small Assembly Station')return smallStationGroups[upgrade||station]||'small-base';
 return 'other';
}
export function fabricationGroups(faction,catalog=products){
 const buckets=new Map(fabricationOrder.map(([id])=>[id,[]]));
 for(const [id,p] of Object.entries(catalog)){
  if((p.faction!=='common'&&p.faction!==faction)||!projectPickerEligible(id,p))continue;
  const rawGroup=p.projectGroup||keyed[id];
  const candidate=rawGroup?.startsWith('small-')?smallStationGroups[p.site]||smallStationGroups[p.site?.split(' · ').at(-1)]||(groupKeys.has(rawGroup)?rawGroup:'small-base')
    :rawGroup==='large-trains'&&p.site==='Train Assembly'?'train-upgrade':rawGroup||projectFallback(p);
  buckets.get(groupKeys.has(candidate)?candidate:'other').push([id,p]);
 }
 return fabricationOrder.map(([id,label])=>({id,label,entries:buckets.get(id).sort(([,a],[,b])=>collation.compare(a.name,b.name))})).filter(g=>g.entries.length);
}
export const farmOrder=Object.freeze([
 ['resources','Recursos y suministros recogidos',['salvage','components','sulfur','coal','rareMetal','coke','petrol','diesel','heavyOil','enrichedOil','water']],
 ['city','Refinería de ciudad',['bmats','emats','hemats','rmats','gravel','aluminumAlloy','copperAlloy','ironAlloy']],
 ['facility','Facility · Materiales procesados',['cmats','pcons','scons','a1','a2','a3','a4','a5','rareAlloys','shielding']]
]);
export function farmGroups(catalog=materials){
 const seen=new Set(),groups=farmOrder.map(([id,label,keys])=>({id,label,keys:keys.filter(k=>Object.hasOwn(catalog,k)).map(k=>{seen.add(k);return k;})}));
 const extra=Object.keys(catalog).filter(k=>!seen.has(k)&&!['Piezas de avión','Piezas navales','Vehículos base'].includes(catalog[k].group)&&!catalog[k].projectOnly);
 groups[2].keys.push(...extra.sort((a,b)=>collation.compare(catalog[a].name,catalog[b].name)));
 return groups.filter(g=>g.keys.length);
}
