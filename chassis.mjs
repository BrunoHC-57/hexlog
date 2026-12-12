import {products} from './catalog.mjs';
import {mpfOrders} from './mpf.mjs';
import {wikiEntityMetadata} from './wiki-entity-labels.mjs';

// Match the documented chassis, not a similarly named vehicle. A wrong or
// ambiguous match is reported as an unpriced prerequisite, never costed as zero.
const key=value=>String(value??'').normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const index=new Map();
for(const [id,p] of Object.entries(products)){
 const metadata=wikiEntityMetadata(id,p);
 if(metadata?.kind!=='vehicle')continue;
 for(const name of new Set([p.name,metadata.name,...metadata.aliases].map(key).filter(Boolean))){
  if(!index.has(name))index.set(name,new Set());
  index.get(name).add(id);
 }
}
export function chassisFor(id){
 const p=products[id];
 if(!p?.baseVehicle)return null;
 const matches=[...(index.get(key(p.baseVehicle))??[])].filter(k=>k!==id&&
  (products[k].faction===p.faction||products[k].faction==='common'));
 return matches.length===1?matches[0]:null;
}

export function chassisUses(result,itemName=p=>p.name){
 const groups=new Map();
 function visit(row){
  for(const base of row.chassis??[]){
   if(!base.unpriced&&base.id){
    const token=JSON.stringify([base.id,base.site]);
    if(!groups.has(token))groups.set(token,{id:base.id,name:itemName(products[base.id],base.id),site:base.site,count:0,materials:{}});
    const group=groups.get(token);
    group.count+=base.requested;
    for(const [id,n] of Object.entries(base.inputs))group.materials[id]=(group.materials[id]||0)+n;
   }
   visit(base);
  }
 }
 for(const p of result.products)visit(p);
 const byMaterial=Object.create(null), mpf=[];
 for(const group of groups.values()){
  for(const [id,quantity] of Object.entries(group.materials)){
   if(!Object.hasOwn(byMaterial,id))byMaterial[id]=[];
   byMaterial[id].push({count:group.count,name:group.name,site:group.site,quantity});
  }
  const route=products[group.id].routes?.find(r=>r.mpf&&Number.isSafeInteger(r.output)&&r.output>1);
  if(route){
   const minCrates=route.mpf.min??3, crateSize=route.output;
   if(group.count<minCrates*crateSize)continue;
   const order=mpfOrders(route,group.count);
   mpf.push({name:group.name,count:group.count,site:group.site,minCrates,crateSize,minimum:minCrates*crateSize,
     produced:order.crates*crateSize,individualInputs:group.materials,mpfInputs:order.inputs});
  }
 }
 return {byMaterial,mpf};
}

export const chassisSitePhrase=site=>({
 'Garage':'en el garaje','Garaje':'en el garaje','Garaje de ciudad':'en el garaje',
 'Shipyard':'en el astillero','Construction Yard':'en el patio de construcción',
})[site]||`en ${site}`;
