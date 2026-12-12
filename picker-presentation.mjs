import {wikiEntityMetadata,wikiDepositEntries} from './wiki-entity-labels.mjs';
import {smallAmmo} from './roles-small-ammo.mjs';
import {navalRoles} from './roles-naval.mjs?v=0.1.6';
import {airLandRoles} from './roles-air-land.mjs';

const verbatimShips=new Set(['bluefin','bowhead','longhook','tummler']);
const clean=x=>String(x??'').normalize('NFD').toLowerCase().replace(/[\p{Diacritic}\p{Punctuation}\p{Separator}\p{Symbol}]/gu,'');
const compare=new Intl.Collator('es',{numeric:true,sensitivity:'base'});
const materialEnglish=Object.freeze({
 salvage:'Salvage',components:'Components',sulfur:'Sulfur',coal:'Coal',rareMetal:'Rare Metal',
 coke:'Coke',petrol:'Petrol',diesel:'Diesel',heavyOil:'Heavy Oil',enrichedOil:'Enriched Oil',water:'Water',
 hemats:'Heavy Explosive Powder',bmats:'Basic Materials',emats:'Explosive Powder',rmats:'Refined Materials',
 gravel:'Gravel',cmats:'Construction Materials',pcons:'Processed Construction Materials',
 scons:'Steel Construction Materials',a1:'Assembly Materials I',a2:'Assembly Materials II',
 a3:'Assembly Materials III',a4:'Assembly Materials IV',a5:'Assembly Materials V',
 rareAlloys:'Rare Alloys',shielding:'Thermal Shielding',aluminumAlloy:'Aluminum Alloy',
 copperAlloy:'Copper Alloy',ironAlloy:'Iron Alloy',
 navalHull:'Naval Hull Segment',navalPlating:'Naval Armor Plating',navalEngine:'Naval Engine',
});
// A material keeps the same ID in both languages. Search labels can include both
// names without forcing both into the visible label.
export function materialPickerLabels(id,material,language='es'){
 const spanish=material.name, english=materialEnglish[id]||spanish;
 return {title:language==='en'?english:spanish, searchAliases:[...new Set([spanish,english])]};
}
export function materialPickerName(id,p){
 const {title,searchAliases}=materialPickerLabels(id,p);
 const original=searchAliases[1];
 return original&&compare.compare(title,original)!==0?`${title} · ${original}`:title;
}
function ensureText(value){return Array.isArray(value)?value.join(' + '):String(value||'');}
export function productRole(id,meta){
 return verbatimShips.has(id)?'':navalRoles[id]||airLandRoles[id]||meta?.shipRole||'';
}
export function catalogPickerLabel(id,p){
 const meta=wikiEntityMetadata(id,p);
 const canonical=meta?.name||p.name;
 // Preserve useful manually reviewed type/role suffixes; do not make those part of the caliber.
 const role=productRole(id,meta);
 const deckShip=verbatimShips.has(id)||p.site==='Dry Dock';
 const [kind,detail]=Object.hasOwn(airLandRoles,id)&&!['pegasus','zealot'].includes(id)?role.split(' · ',2):[role,''];
 const ammo=deckShip?'':p.ammo||smallAmmo[id]||detail||ensureText(meta?.ammo);
 let display=meta?.displayName||canonical;
 // Some canonical names end in the same caliber the short badge repeats.
 const ending=display.match(/(?:[ ·–—-]+)(\d+(?:[.,]\d+)?\s*mm)$/iu);
 if(ending&&clean(ending[1])===clean(ammo))display=display.slice(0,ending.index).trimEnd();
 return {title:kind?`${display} · ${kind}`:display,ammo,canonical,kind:meta?.kind,role:ensureText(meta?.aliases)};
}

export function depotCatalogue(materials,products){
 const result=new Map();
 for(const entry of wikiDepositEntries){
  const display=entry.displayName||entry.name;
  result.set(clean(entry.name),{name:entry.name,title:entry.shipRole?`${display} · ${entry.shipRole}`:display,
    ammo:ensureText(entry.ammo),alias:ensureText(entry.aliases)});
 }
 for(const [id,p] of Object.entries(products)){
  const shown=catalogPickerLabel(id,p),k=clean(shown.canonical);
  if(k)result.set(k,{name:shown.canonical,title:shown.title,ammo:shown.ammo,alias:[p.name,shown.role].join(' ')});
 }
 for(const [id,p] of Object.entries(materials)){
  const original=materialEnglish[id]||p.name, k=clean(original);
  if(!k)continue;
  const known=result.get(k);
  if(known&&clean(p.name)!==k)known.alias=[known.alias,p.name].filter(Boolean).join(' ');
  else if(!known)result.set(k,{name:original,title:materialPickerName(id,p),ammo:'',alias:p.name});
 }
 return [...result.values()].sort((a,b)=>compare.compare(a.name,b.name));
}
