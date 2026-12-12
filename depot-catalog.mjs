import {materials,products} from './catalog.mjs';
import {catalogPickerLabel} from './picker-presentation.mjs?v=0.1.78';
import {wikiDepositEntries,wikiEntityMetadata} from './wiki-entity-labels.mjs';

// Each format represents an entry in the stockpile, not its loading area or
// inventory. A vehicle transported as a package is not necessarily a vehicle crate.
export const depotStorageSources = Object.freeze([
  'https://foxhole.wiki.gg/wiki/Storage_Depot',
  'https://foxhole.wiki.gg/wiki/Seaport',
  'https://foxhole.wiki.gg/wiki/Aircraft_Depot',
  'https://foxhole.wiki.gg/wiki/Stockpile',
  'https://foxhole.wiki.gg/wiki/Ship',
  'https://foxhole.wiki.gg/wiki/Aircraft',
  'https://foxhole.wiki.gg/wiki/Shippable_Crate',
  'https://foxhole.wiki.gg/wiki/Materials',
  'https://foxhole.wiki.gg/wiki/Large_Structure_Parts',
  'https://foxhole.wiki.gg/wiki/Acheron',
  'https://foxhole.wiki.gg/wiki/Colonial_Aircraft_Mechanical_Parts_(Small)'
]);
const normal = value=>String(value??'').normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const validTypes = new Set(['storage','seaport','aircraft']);
const typeOf = type=>type==null||type===''?'storage':type;
const collator = new Intl.Collator('es',{sensitivity:'base',numeric:true});
const all=[];

const aircraftTiny = new Set(['vehicle:AircraftScoutC','vehicle:AircraftScout2C','vehicle:AircraftScoutW','vehicle:AircraftScout2W']);
const smallShips=new Set(['Light Boat','Gunboat','Siege Boat','Light Submarine','Mine Boat','Barge','Freighter','Light Freighter','Gunship']);
const land=new Set([
  'Armoured Car','Assault Tank','Light Tank','Truck','Light Utility Vehicle','Half-Track','Cruiser Tank',
  'Tankette','Motorcycle','Trailer','Field Mortar','Large Field Gun','Field AT Gun','Heavy-Duty Truck',
  'Field AT Rifle','Transport Bus','Fire Engine','Fuel Tanker','Ambulance','Half-Track Motorcycle',
  'Field Machine Gun','Destroyer Tank','Field Artillery','Large Field Mortar','Heavy Field Gun',
  'Heavy Field Cannon','Field Cannon','Crane','Advanced Construction Vehicle','Flatbed Truck','Harvester',
  'Flatbed Concrete Truck','Construction Vehicle','Light Infantry Tank','Siege Tank','Field Launcher','Scout Tank',
  // These are tracked amphibious vehicles, not the separate ship type “Landing Ship”.
  'Landing APC',
]);
const knownCratedMaterials=new Set([
  'item:Cloth','item:Wood','item:Explosive','item:HeavyExplosive','item:Diesel','item:Petrol',
  'item:FacilityMaterials1','item:FacilityMaterials2','item:FacilityMaterials3','item:FacilityMaterials4',
  'item:FacilityMaterials5','item:FacilityMaterials6','item:FacilityMaterials7','item:FacilityMaterials8',
  'item:FacilityMaterials9','item:FacilityMaterials10','item:FacilityMaterials11',
  'item:AluminumA','item:CopperA','item:IronA','item:GroundMaterials',
]);
// Crating support must come from an actual crate field, a verified factory/MPF
// route, or specific storage documentation. Exclude raw material transport.
const cratePack = p=>p.packs?.some(pack=>/^Caja(?:\b|\s)/i.test(pack.name)&&Number.isSafeInteger(pack.size)&&pack.size>0);
const routeMpf = p=>p.routes?.some(route=>route.mpf&&Number.isSafeInteger(route.output)&&route.output>0);
const broadCategory = (e,p)=>{
  if(e.kind==='vehicle')return 'Vehicles';
  if(e.kind==='structure')return 'Shippable Structures';
  const factory=p?.factoryCategory;
  if(factory)return factory==='Resources'?'Resource':factory;
  if(/^(?:Material|Large Material|Technology Material|Liquid)$/.test(e.type))return 'Resource';
  if(/(?:Ammo|Magazine|Shell|Torpedo|Bomb|Propelled Explosive)$/.test(e.type)||p?.calcGroup==='ammunition')return 'Heavy Ammunition';
  if(/Uniform$/.test(e.type))return 'Uniforms';
  return 'Otros';
};
const byEntity = new Map();
for(const [id,p] of Object.entries(products)){
  const e=wikiEntityMetadata(id,p);
  if(!e)continue;
  const rows=byEntity.get(e.id)||[];
  rows.push({id,p,shown:catalogPickerLabel(id,p)});
  byEntity.set(e.id,rows);
}
const materialsByEntity=new Map();
for(const [id,m] of Object.entries(materials)){
  const e=wikiEntityMetadata(id,m);
  if(!e)continue;
  const aliases=materialsByEntity.get(e.id)||[];
  aliases.push(id,m.name);
  materialsByEntity.set(e.id,aliases);
}

function formatsFor(e, productRows, type){
  const hasMpf=productRows.some(({p})=>routeMpf(p));
  if(e.kind==='vehicle'){
    if(/Aircraft$/.test(e.type)){
      if(type!=='aircraft')return [];
      return aircraftTiny.has(e.id)?['unit']:['crate','unit'];
    }
    if(smallShips.has(e.type))return type==='seaport'?(hasMpf?['crate','unit']:['unit']):[];
    if(!land.has(e.type))return [];
    return hasMpf?['crate','unit']:['unit'];
  }
  if(e.kind==='structure'){
    if(hasMpf)return ['crate','unit'];
    if(e.type==='Large Structure Part')return type!=='aircraft'?['unit']:[];
    if(e.type==='Player Manned Defense')return ['unit']; // shippable emplacement, not a deployed tripod
    // Do not list the generic Shippable Crate itself. Its cargo is recorded by name.
    return [];
  }
  if(e.type==='Raw Material')return [];
  if(/Aircraft Part$/.test(e.type)){
    if(!/\(Small\)$/.test(e.name))return [];
    return type==='aircraft'?['crate','unit']:['crate'];
  }
  if(knownCratedMaterials.has(e.id)||productRows.some(({p})=>cratePack(p)||routeMpf(p)))return ['crate'];
  return [];
}

const nameOwners=new Map();
const aliasOwners=new Map();
function addName(map,name,row){
  const key=normal(name);
  if(!key)return;
  const owner=map.get(key);
  map.set(key, map.has(key)&&owner!==row?null:row);
}
for(const e of wikiDepositEntries){
  const matching=byEntity.get(e.id)||[];
  const p=matching[0]?.p, shown=matching[0]?.shown;
  const role=[e.shipRole,...e.aliases].filter(Boolean).join(' · ');
  const fallback=e.displayName||e.name;
  const title=shown?.title||(e.shipRole?fallback+' · '+e.shipRole:fallback);
  const known={
    category:broadCategory(e,p),name:e.name,title,ammo:shown?.ammo||e.ammo||'',role
  };
  const entry={known,formats:Object.fromEntries([...validTypes].map(type=>[type,formatsFor(e,matching,type)]))};
  // Keep unsupported/ambiguous canonical names in the index to prevent aliases
  // accidentally granting storage to a different entity with a similar name.
  addName(nameOwners,e.name,entry);
  const nickname=e.name.match(/“([^”]+)”/)?.[1];
  for(const name of [e.id,e.displayName,nickname,...e.aliases,...(materialsByEntity.get(e.id)||[]),
      ...matching.flatMap(({id,p})=>[id,p.name])])addName(aliasOwners,name,entry);
  if(Object.values(entry.formats).some(formats=>formats.length))all.push(entry);
}

export function depotStorageFormats(name,type='storage'){
  const t=typeOf(type),k=normal(name);
  if(!k||!validTypes.has(t))return [];
  const found=nameOwners.has(k)?nameOwners.get(k):aliasOwners.get(k);
  return [...(found?.formats[t]||[])];
}

export function depotCatalogueFor(type='storage',categoryFor){
  const t=typeOf(type);
  if(!validTypes.has(t))return [];
  return all.filter(e=>e.formats[t].length&&nameOwners.get(normal(e.known.name))===e).map(({known,formats})=>{
    const category=typeof categoryFor==='function'?categoryFor(known.name):null;
    return {...known,category:category&&category!=='Otros'?category:known.category,formats:[...formats[t]]};
  }).sort((a,b)=>collator.compare(a.name,b.name));
}
