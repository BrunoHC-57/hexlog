import {extraRows} from './catalog-extra-data.mjs';
import {mpfRoute} from './mpf.mjs';

const wiki=page=>'https://foxhole.wiki.gg/wiki/'+encodeURIComponent(page.replaceAll(' ','_'));
const normalized=x=>String(x||'').normalize('NFD').toLowerCase().replace(/[\p{Diacritic}\p{Punctuation}\p{Separator}\p{Symbol}]/gu,'');
const aliases={
  'A0E-9 Rocket Warhead':'extra-common-a0e-9-rocket-warhead',
  'A0E-9 Rocket Body':'extra-common-a0e-9-rocket-body',
  'A0E-9 Rocket Booster':'extra-common-a0e-9-rocket-booster',
  '120-68 “Koronides” Field Gun':'koronides','250mm “Purity” Shell':'ammo250Purity','250mm “Fury” Shell':'city250mmFuryShell',
  '950-70b Anti-Aircraft Shell':'ammo950','Tenta Torpedo':'tenta','BMS - Black Bolt':'blackbolt',
  'V-5b “Pegasus”':'pegasus','Lance-36 “Battle Tank”':'lance',
  'Flood Mk. I':'flood','Daimon eO-1 “Siren”':'siren',
  'Bluefin':'bluefin','Bowhead':'bowhead','Longhook':'longhook',
  'C-50 “Conqueror”':'conqueror','Titan':'titan','Poseidon':'poseidon','Callahan':'callahan',
};
const clean=new Map(Object.entries(aliases).map(([k,v])=>[normalized(k),v]));
const itemGroups={
 'Ammunition Factory':'Facility · Ammunition Factory',
 'Infantry Kit Factory':'Facility · Infantry Kit Factory',
 'Aircraft Maintenance Factory':'Facility · Aircraft Maintenance Factory',
 'Materials Factory':'Facility · Materiales',
 'Metalworks Factory':'Facility · Materiales',
 'Coal Refinery':'Facility · Materiales',
 'Oil Refinery':'Facility · Combustibles',
 'Concrete Mixer':'Facility · Materiales',
 'Refinery':'Refinería de ciudad y materiales'
};
const addedNames={
 crudeOil:'Petróleo crudo',aluminumOre:'Mineral de aluminio',copperOre:'Mineral de cobre',ironOre:'Mineral de hierro',
 damagedComponents:'Componentes dañados',unstableSubstances:'Unstable Substances',rareMaterials:'Rare Materials',
 metalBeamItem:'Metal Beam',flameAmmoItem:'Flame Ammo',purityItem:'250mm Purity',
};
for(const faction of ['Colonial','Warden']) for(const size of ['Small','Large']) {
 addedNames['damaged'+size+'Engine'+faction]=`Motor dañado ${faction} (${size==='Small'?'pequeño':'grande'})`;
 addedNames['damaged'+size+'Parts'+faction]=`Piezas dañadas ${faction} (${size==='Small'?'pequeñas':'grandes'})`;
}
export const extraMaterials=Object.fromEntries(Object.entries(addedNames).map(([k,name])=>[k,{
 name,group:'Insumos de fabricación',unit:k==='crudeOil'?'L':'ud.',projectOnly:true,
 ...(k==='crudeOil'?{capacity:5000,carrier:'Contenedor de líquidos',canister:50}:{})
}]));
const extraKey=(n,f)=>'extra-'+f+'-'+n.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const sameInputs=(a,b)=>Object.keys(a).length===Object.keys(b).length&&Object.entries(a).every(([k,n])=>b[k]===n);
const equivalent=(a,b)=>a.output===b.output&&sameInputs(a.inputs,b.inputs)&&
 (normalized(a.site)===normalized(b.site)||normalized(a.site).endsWith(normalized(b.site))||normalized(b.site).endsWith(normalized(a.site))||
  (a.site==='Garaje'&&b.site==='Garage')||(a.site==='Refinería de ciudad'&&b.site==='Refinery'));
const pageName=p=>{try{return decodeURIComponent(new URL(p.source).pathname.split('/').at(-1)).replaceAll('_',' ')}catch{return ''}};
const keyForSource=(source,upgrade)=>'verified-'+extraKey([source,upgrade].filter(Boolean).join(' '),'').slice(7);
const groupFor=(source,upgrade)=>itemGroups[source]||(source==='Small Assembly Station'?upgrade||source:source==='Large Assembly Station'?upgrade||source:source);
const sourceNames={Garage:'Garaje de ciudad',Shipyard:'Astillero de ciudad','Construction Yard':'Patio de construcción de ciudad',Refinery:'Refinería de ciudad'};

export function incorporateExtraRecipes(products,materials){
 const index=new Map(), articleIndex=new Map();
 function indexEntry(k,p){
  const n=normalized(p.name.split(' · ')[0]), article=normalized(pageName(p));
  index.set(n+'/'+p.faction,k);
  if(article) {
   const a=article+'/'+p.faction;
   articleIndex.set(a,articleIndex.has(a)&&articleIndex.get(a)!==k?'':k);
  }
  if(p.wikiName)index.set(normalized(p.wikiName)+'/'+p.faction,k);
 }
 for(const [k,p] of Object.entries(products))indexEntry(k,p);
 for(const [name,page,source,upgrade,faction,inputs,output,crate,minutes,mw,isMpf,baseVehicle,type,unit] of extraRows){
  const n=normalized(name);
  if(!Object.keys(inputs).every(k=>Object.hasOwn(materials,k)))continue;
  const k=clean.get(n)||index.get(n+'/'+faction)||articleIndex.get(normalized(page)+'/'+faction)||extraKey(name,faction);
  const old=products[k];
  // Do not change project defaults or add unrelated blueprint-based variants to an existing project.
  if(old&&old.faction!==faction)continue;
  if(old&&type==='vehicle'&&!['Garage','Shipyard','Construction Yard'].includes(source))continue;
  if(!old&&source==='Large Assembly Station'&&upgrade==='Aircraft Assembly')continue;
  if(old&&type==='vehicle'&&Boolean(baseVehicle)!==Boolean(old.baseVehicle))continue;
  const site=[source,upgrade].filter(Boolean).join(' · ');
  const packSize=crate||(isMpf?3:0);
  const route={id:keyForSource(source,upgrade),name:sourceNames[source]||`Facility · ${upgrade||source}`,
   site,inputs,output,minutes,source:wiki(page),...(mw?{mw}:{})};
  const prior=old?.routes|| (old?[{...old,id:'default',name:sourceNames[old.site]||old.site,output:old.output||1}]:[]);
  const isDuplicate=prior.some(r=>equivalent(r,route));
  const alternatives=[...prior];
  if(!isDuplicate) {
   if(alternatives.some(r=>r.id===route.id))route.id+='-'+(alternatives.length+1);
   alternatives.push(route);
  }
  if(isMpf&&packSize&&!alternatives.some(r=>r.mpf)) {
   // Falchion's Mass Production Tank bonus yields five vehicles per crate,
   // but the undiscounted crate is priced as three. All other catalogue
   // products keep their own verified crate-size multiplier.
   const isFalchion=n==='85kbfalchion'&&faction==='colonial'&&source==='Garage'&&packSize===5;
   const costedUnits=isFalchion?3:packSize;
   const base=Object.fromEntries(Object.entries(inputs).map(([key,q])=>[key,q*costedUnits]));
   const materialPerVehicle=Object.values(inputs).reduce((a,b)=>a+b,0);
   alternatives.push(mpfRoute({inputs:base,output:packSize},{
    max:5,minutes:materialPerVehicle*50/60,site:'Mass Production Factory · '+(type==='structure'?'Structures':'Vehicles')
   }));
  }
  if(old) {
   if(alternatives.length>prior.length)products[k]={...old,routes:alternatives,...(!old.packs?.length&&packSize>1?{packs:[{name:'Caja',size:packSize}]}:{})};
  }else{
   const group=groupFor(source,upgrade);
   products[k]={name,faction,inputs,site,minutes,calcGroup:'extra',calcSection:group,source:wiki(page),
    routes:alternatives,...(baseVehicle?{baseVehicle}:{}),...(unit?{unit}:{}),...(mw?{mw}:{}),
    ...(packSize>1?{packs:[{name:'Caja',size:packSize}]}:{})};
   indexEntry(k,products[k]);
  }
 }
}
