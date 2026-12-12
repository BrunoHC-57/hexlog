import {incorporateWikiVerifiedRecipes} from './wiki-verified-recipes.mjs';
import {mergeCityProducts,cityCatalogSources} from './catalog-city.mjs';
import {incorporateExtraRecipes,extraMaterials} from './catalog-extra.mjs';
import {logisticsProducts} from './catalog-logistics.mjs';
import {ammunitionProducts} from './catalog-ammunition.mjs';
import {variantProducts} from './catalog-variants.mjs';
import {largeProducts,largeMaterials,largeRecipes} from './catalog-large.mjs';
const wiki = slug => 'https://foxhole.wiki.gg/wiki/' + slug;
export const version = '1.68';
export const catalogVersion = version;
export const catalogMeta = {
  version, checked: '2026-12-09',
  scope: 'Catálogo de recetas verificadas de Factory, MPF, talleres urbanos y facilities. No incluye artículos sin receta pública fiable ni el combustible operativo de las máquinas. Comprueba los desbloqueos en el juego.',
  sources: [...cityCatalogSources,...['Large_Assembly_Station','Aircraft_Maintenance_Factory','Forge','Processed_Construction_Materials','Coke','Refinery','Rare_Alloys','Template:Production','Mass_Production_Factory','Tenta_Torpedo','Resource_Container','Liquid_Container','Water','Petrol','Diesel','Heavy_Oil','Enriched_Oil','Dry_Dock','Small_Assembly_Station','Explosive_Powder','Refined_Materials','Factory','Infantry_Kit_Factory','Ammunition_Factory','120mm','150mm'].map(wiki)]
};
const m = (name, group, capacity, unit='ud.', carrier) => ({name, group, ...(capacity ? {capacity,carrier} : {}), unit});
// A Liquid Container stores 100 full bidones of a single fluid.
const liquid = (name,canister) => ({
  ...m(name,'Líquidos',canister * 100,'L','Contenedor de líquidos'),
  canister
});
export const materials = {
  ...largeMaterials,
  ...extraMaterials,
  salvage:m('Chatarra','Brutos',5000,'ud.','Contenedor de recursos'),
  components:m('Componentes','Brutos',5000,'ud.','Contenedor de recursos'),
  sulfur:m('Azufre','Brutos',5000,'ud.','Contenedor de recursos'),
  coal:m('Carbón','Brutos',5000,'ud.','Contenedor de recursos'),
  rareMetal:m('Rare Metal','Brutos',5000,'ud.','Contenedor de recursos'),
  coke:m('Coque','Refinados',5000,'ud.','Contenedor de recursos'),
  petrol:liquid('Petrol',50),
  diesel:liquid('Diésel',100),
  heavyOil:liquid('Heavy Oil',30),
  enrichedOil:liquid('Enriched Oil',30),
  water:liquid('Agua',50),
  hemats:m('HEmats','Refinados',5000,'ud.','Contenedor de recursos'),
  bmats:m('Bmats','Refinados',undefined),
  emats:m('Emats','Refinados',5000,'ud.','Contenedor de recursos'),
  rmats:m('Rmats','Refinados',undefined),
  gravel:m('Grava','Refinados',5000,'ud.','Contenedor de recursos'),
  cmats:m('Cmats','Materiales de facility',120,'ud.','Palé'),
  pcons:m('Pcons','Materiales de facility',120,'ud.','Palé'),
  scons:m('Scons','Materiales de facility',120,'ud.','Palé'),
  a1:m('A1','Materiales de facility',120,'ud.','Palé'),
  a2:m('A2','Materiales de facility',120,'ud.','Palé'),
  a3:m('A3','Materiales de facility',120,'ud.','Palé'),
  a4:m('A4','Materiales de facility',120,'ud.','Palé'),
  a5:m('A5','Materiales de facility',120,'ud.','Palé'),
  rareAlloys:m('Rare Alloys','Materiales de facility',120,'ud.','Palé'),
  shielding:m('Protección térmica','Materiales de facility',120,'ud.','Palé'),
  smallEngineColonial:m('Motor pequeño Colonial','Piezas de avión'),
  smallPartsColonial:m('Pieza mecánica pequeña Colonial','Piezas de avión'),
  smallEngineWarden:m('Motor pequeño Warden','Piezas de avión'),
  smallPartsWarden:m('Pieza mecánica pequeña Warden','Piezas de avión'),
  largeEngineColonial:m('Motor grande Colonial','Piezas de avión'),
  largePartsColonial:m('Pieza mecánica grande Colonial','Piezas de avión')
};
const forge='Forge', metal='Metalworks Factory', blast='Blast Furnace', engineering='Engineering Station', amf='Aircraft Maintenance Factory', las='Large Assembly Station', aa='Aircraft Assembly', large='Strategic Maintenance Hangar', shell='Large Shell Factory';
const r=(id,name,out,inputs,site,minutes,mw)=>({id,name,out,inputs,site,minutes,...(mw!==undefined?{mw}:{})});
export const recipes = {
  ...largeRecipes,
  emats:[r('town-emats','Refinería de ciudad',1,{salvage:5},'Refinería de ciudad',9.375/60)],
  rmats:[r('town-rmats','Refinería de ciudad',1,{components:20},'Refinería de ciudad',40/60)],
  gravel:[r('town-gravel-coal','Grava de carbón',1,{coal:5},'Refinería de ciudad',1.2/60),r('town-gravel-salvage','Grava de chatarra',1,{salvage:6},'Refinería de ciudad',1.2/60)],
  bmats:[r('town-bmats','Refinería de ciudad',1,{salvage:2},'Refinería de ciudad',0.48/60)],
  hemats:[r('town-hemats','Refinería de ciudad',1,{sulfur:5},'Refinería de ciudad',.25)],
  cmats:[
    r('basic-cmats','Base / Forge',1,{salvage:10},'Materials Factory',25/60,2),
    r('press-cmats','Metal Press',3,{salvage:15,petrol:25},'Metal Press',25/60,4),
    r('smelter-cmats','Smelter',3,{salvage:15,coke:25},'Smelter',25/60,4)],
  pcons:[
    r('blast-pcons','Blast Furnace',3,{cmats:3,components:55,heavyOil:6},blast,1,8),
    r('base-pcons','Metalworks básica',1,{cmats:3,components:20},metal,1,5),
    r('recycler-pcons','Recycler',1,{cmats:15,metalBeamItem:1,heavyOil:10},metal+' · Recycler',1.5,8)],
  metalBeamItem:[r('town-metal-beam','Fábrica de ciudad',5,{bmats:25},'Factory · Utility',20/60)],
  coke:[r('base-coke','Coal Refinery básica',180,{coal:200},'Coal Refinery',4.5,3)],
  scons:[
    r('heavy-scons','Engineering con Heavy Oil',1,{pcons:3,coke:200,sulfur:65,heavyOil:35},engineering,1.5,9),
    r('enriched-scons','Engineering con Enriched Oil',3,{pcons:9,coke:375,enrichedOil:90,water:100},engineering,1.5,12)],
  a1:[r('forge-a1','Forge',1,{salvage:15,coke:75},forge,1,2)],
  a2:[r('forge-a2','Forge',1,{salvage:15,petrol:50},forge,1,2)],
  a3:[r('blast-a3','Blast Furnace',1,{cmats:3,sulfur:20},blast,2,5)],
  a4:[r('blast-a4','Blast Furnace',1,{pcons:1,heavyOil:66},blast,2,5)],
  a5:[r('engineering-a5','Engineering Station',1,{scons:3,coke:245,a1:10,a2:10},engineering,2,8)],
  rareAlloys:[r('blast-rares','Blast Furnace · Dry Dock',1,{rareMetal:20,pcons:5,coke:60},blast,3,10)],
  shielding:[r('ammo-shielding','Ammunition Factory',1,{cmats:2,a4:5},'Ammunition Factory',25,4)],
  smallEngineColonial:[r('amf-colonial-engine','Fabricar motor Colonial',1,{pcons:95,a4:25},amf,20,10)],
  smallPartsColonial:[r('amf-colonial-parts','Fabricar pieza Colonial',1,{pcons:35,a3:25},amf,20,10)],
  smallEngineWarden:[r('amf-warden-engine','Fabricar motor Warden',1,{pcons:95,a4:25},amf,20,10)],
  smallPartsWarden:[r('amf-warden-parts','Fabricar pieza Warden',1,{pcons:35,a3:25},amf,20,10)],
  largeEngineColonial:[r('amf-colonial-large-engine','Fabricar motor grande Colonial',1,{scons:15,a4:25},large,20,10)],
  largePartsColonial:[r('amf-colonial-large-parts','Fabricar pieza grande Colonial',1,{scons:5,a3:25},large,20,10)]
};
export const defaultChoices = Object.freeze({rareAlloys:'external'});
const p=(name,faction,inputs,site,minutes,tech,slug,mw)=>({name,faction,inputs,site,minutes,tech,source:wiki(slug),...(mw!==undefined?{mw}:{})});
export const products = mergeCityProducts({
  ...logisticsProducts,
  ...ammunitionProducts,
  ...variantProducts,
  ...largeProducts,
  siren:p('Daimon eO-1 Siren','colonial',{pcons:40,a1:85,a2:100,a3:55,rareAlloys:4,smallEngineColonial:2,smallPartsColonial:5},aa,60,'Siren','Large_Assembly_Station',8),
  tenta:p('Tenta','common',{hemats:14,pcons:2},shell,4,'Tenta','Tenta_Torpedo',6),
  blackbolt:p('BMS Black Bolt','common',{pcons:200,a1:60,a4:50},las,360,'Black Bolt','BMS_Black_Bolt',8),
  longrider:p('BMS Longrider','common',{pcons:20,a2:15,a3:10},las,30,'Black Bolt','BMS_Longrider',8),
  rockhold:p('BMS Rockhold','common',{pcons:20,a2:15,a3:5},las,30,'Black Bolt','BMS_Rockhold',8),
  hauler:p('R-1 Hauler','colonial',{bmats:100},'Garaje',null,null,'Basic_Materials'),
  dunne:p('Dunne Transport','warden',{bmats:100},'Garaje',null,null,'Basic_Materials'),
  myrmidon:p('Mergo-4 Myrmidon','colonial',{pcons:40,a1:85,a2:175,a3:50,rareAlloys:4,smallEngineColonial:1,smallPartsColonial:5},aa,60,'Myrmidon','Myrmidon',8),
  blindSilver:p('Toxot-902 Blind Silver','colonial',{pcons:40,a3:50,a4:50,rareAlloys:2,smallEngineColonial:1,smallPartsColonial:5},aa,60,'Blind Silver','Blind_Silver',8),
  manowar:p('M925 Austringer Man-O-War','warden',{pcons:25,a1:85,a2:100,a3:20,rareAlloys:4,smallEngineWarden:3,smallPartsWarden:5},aa,60,'Man-O-War','Austringer',8),
  harbinger:p('Luminary Mk. II Harbinger','warden',{pcons:40,a3:50,a4:50,rareAlloys:2,smallEngineWarden:1,smallPartsWarden:5},aa,60,'Harbinger','Harbinger',8),
  pegasus:p('V-5b Pegasus','colonial',{scons:5,a3:20,a4:20,rareAlloys:6,shielding:10,largeEngineColonial:2,largePartsColonial:6},aa,120,'Pegasus','V-5b_Pegasus',8),
  lance:p('Lance-36','colonial',{scons:50,a3:30,a4:60,a5:35},'Heavy Tank Assembly',1080,'Lance-36','Lance-36',8),
  flood:p('Flood Mk. I','warden',{scons:50,a3:30,a4:60,a5:35},'Heavy Tank Assembly',1080,'Flood Mk. I','Flood_Mk._I',8)
});
incorporateExtraRecipes(products,materials);
incorporateWikiVerifiedRecipes(products,materials,recipes);
export const presets = [
  {id:'siren-kit',name:'Siren + 2 Tenta',items:{siren:1,tenta:2}},
  {id:'train-kit',name:'Black Bolt + 2 Longrider',items:{blackbolt:1,longrider:2}}
];

// Old saves could point Warhead at phantom Body/Booster routes because the
// three products share a wiki article. Keep their saved goal readable as Warhead.
const rocketWarhead='extra-common-a0e-9-rocket-warhead';
const oldPhantomWarheadRoutes=new Set([
 'verified-small-assembly-station-advanced-structure-manufactory-2',
 'verified-small-assembly-station-advanced-structure-manufactory-3',
]);
export function canonicalProductRoute(id,selected){
 return id===rocketWarhead&&oldPhantomWarheadRoutes.has(selected)
  ?'verified-small-assembly-station-advanced-structure-manufactory':selected;
}
