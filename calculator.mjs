import {materialPickerLabels} from './picker-presentation.mjs?v=0.1.78';
import {ui,formatUI,uiLanguage} from './i18n.mjs?v=0.1.83';
import {inlineSiteName} from './site-icon-art.mjs?v=0.1.87';
import {inlineItemName} from './depot-icons.mjs?v=0.1.87';
import {chassisUses,chassisSitePhrase} from './chassis.mjs';
import {cityRouteAdvice} from './city-advice.mjs';
import {materials,products,recipes,defaultChoices} from './catalog.mjs';
import {plan,productRoute} from './core.mjs';
import {fabricationGroups} from './catalog-groups.mjs';

// Keep resolving the legacy ID in saved operations; don't offer a second
// selectable copy of the same Colonial gun in a new operation.
const hiddenLegacyProducts=new Set(['extra-colonial-50-500-thunderbolt-cannon']);

const cityGroups=['Small Arms','Heavy Arms','Heavy Ammunition','Utility','Medical','Resources','Uniforms'];
const fieldArtillery=new Set(['waspNest','skycaller','jester','retiarius','hadesNet']);
const extraGroups=[['Artillería y cañones de campo',(p,id)=>p.calcGroup==='artillery'||fieldArtillery.has(id)],
 ['Munición exclusiva de facility',p=>p.calcGroup==='ammunition'],
 ['Refinería de ciudad y materiales',p=>p.calcGroup==='logistics'||p.calcSection==='Refinería de ciudad y materiales']];
export const MAX_OPERATION_UNITS=1000000;
const collator=new Intl.Collator('es',{sensitivity:'base',numeric:true});
const factoryGroup=p=>{
 if(p.factoryCategory)return p.factoryCategory;
 const name=(p.routes||[p]).map(r=>r.site?.match(/^Factory · (.+)$/)?.[1]).find(Boolean);
 return name==='Supplies'?'Resources':name;
};
export function operationGroups(faction){
 const catalog=Object.entries(products).filter(([id,p])=>!hiddenLegacyProducts.has(id)&&(p.faction==='common'||p.faction===faction));
 const remaining=new Map(catalog), result=[];
 const append=(label,filter)=>{
  const entries=[...remaining].filter(([id,p])=>filter(p,id)).sort(([,a],[,b])=>collator.compare(a.name,b.name));
  if(entries.length){result.push({label,entries});for(const [id] of entries)remaining.delete(id);}
 };
 for(const name of cityGroups)append(name,p=>factoryGroup(p)===name);
 for(const [name,filter] of extraGroups)append(name,filter);
 for(const section of [...new Set([...remaining.values()].map(p=>p.calcSection).filter(Boolean))].sort(collator.compare))append(section,p=>p.calcSection===section);
 append('Fabricación en facility',p=>!!p.calcGroup);
 for(const g of fabricationGroups(faction,Object.fromEntries(remaining)))result.push({label:g.label,entries:g.entries});
 return result;
}
export function displayedRoutes(p){
 const routes=p.routes||[];
 return routes.filter(r=>!/^city-mpf-[3-9]$/.test(r.id)||!routes.some(x=>x.mpf));
}
export function batchPacks(key){
 const p=products[key];
 if(!p||!Array.isArray(p.packs))return [];
 return p.packs.filter(x=>typeof x?.name==='string'&&Number.isSafeInteger(x.size)&&x.size>1);
}
export function operationQuantity(raw,pack='1'){
 const q=Number(raw),s=Number(pack),total=q*s;
 if(!Number.isSafeInteger(q)||!Number.isSafeInteger(s)||q<1||s<1||!Number.isSafeInteger(total)||total>MAX_OPERATION_UNITS)throw Error('Introduce una cantidad entera entre 1 y 1.000.000 de unidades.');
 return total;
}
export function makeOperation(){return {items:{},choices:{},production:{},lines:[],tab:'direct',expanded:new Set()};}
export function makeOperationDrafts(){
 const drafts=new Map();
 return {
  forFaction(faction){
   if(!drafts.has(faction))drafts.set(faction,makeOperation());
   return drafts.get(faction);
  },
  reset(faction){const draft=makeOperation();drafts.set(faction,draft);return draft;},
 };
}
let nextLine=0;
export function addOperationLine(model,productId,quantity,selected){
 const routeId=productRoute(productId,selected).id;
 const existing=model.lines.find(line=>line.productId===productId&&line.routeId===routeId);
 if(existing){
  existing.quantity=operationQuantity(existing.quantity+operationQuantity(quantity));
  return existing;
 }
 const line={id:'line-'+(++nextLine),productId,quantity:operationQuantity(quantity),routeId};
 model.lines.push(line);
 return line;
}
export function changeOperationRoute(model,line,nextRoute){
 const routeId=productRoute(line.productId,nextRoute).id;
 const other=model.lines.find(row=>row!==line&&row.productId===line.productId&&row.routeId===routeId);
 if(!other){line.routeId=routeId;return line;}
 other.quantity=operationQuantity(other.quantity+line.quantity);
 if(model.expanded.delete(line.id))model.expanded.add(other.id);
 model.lines=model.lines.filter(row=>row!==line);
 return other;
}
export function operationProjectFields(model){
 const items=Object.create(null), productChoices=Object.create(null);
 for(const line of model.lines){
  if(Object.hasOwn(items,line.productId))delete productChoices[line.productId];
  else productChoices[line.productId]=line.routeId;
  items[line.productId]=(items[line.productId]||0)+line.quantity;
 }
 return {items:{...items},choices:operationChoices(model),productChoices:{...productChoices},
   productionLines:model.lines.map(line=>({...line})),includeChassis:true};
}
export function operationChoices(m){
 const choices=Object.fromEntries(Object.entries(defaultChoices).flatMap(([k,id])=>id==='external'&&recipes[k]?.length?[[k,recipes[k][0].id]]:[]));
 return {...choices,...Object.fromEntries(Object.entries(m.choices).filter(([,r])=>r!=='external'))};
}
export function operationPlan(m){return plan(m.items,operationChoices(m),{},m.production,{includeChassis:true,lines:m.lines?.length?m.lines:undefined});}
const materialRouteName=r=>r.site.startsWith('Factory · ')?r.site.replace('Factory · ','Ciudad · Factory · '):r.site.startsWith('Refinería')?`Ciudad · ${r.site.replace(' de ciudad','')}${r.name===r.site?'':` (${r.name})`}`:`Facility · ${r.site}${[r.site,'Forge'].includes(r.name)?'':r.site==='Engineering Station'?` (${r.name.includes('Enriched')?'Enriched Oil':'Heavy Oil'})`:''}`;

const fmt=formatUI;
const shownMaterial=id=>materials[id]?materialPickerLabels(id,materials[id],uiLanguage()).title:id;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function qtyLabel({unit},n){return `${fmt(n)} ${unit==='L'?'L':n===1?ui(unit==='ud.'?unit:'unidad'):ui(unit||'ud.')}`;}
function packaging(p,k,n){
 const packs=batchPacks(k);
 return packs.map(({name,size})=>n>=size?`${fmt(Math.floor(n/size))} × ${ui(name)}${n%size?` + ${fmt(n%size)} ${ui('ud.')}`:''}`:'').filter(Boolean).join(' · ');
}
function machineTime(minutes){
 if(minutes==null)return ui("Sin tiempo estimado");
 if(minutes<1){const s=minutes*60;return `${fmt(s)} s`}
 const n=Math.round(minutes);
 return n<60?`${n} min`:`${Math.floor(n/60)} h${n%60?` ${n%60} min`:''}`;
}
function button(label,action,style='',attrs=''){return `<button type="button" class="${style}" data-action="${action}" ${attrs}>${esc(label)}</button>`}
export function renderOperation(root,model,{header='',factionName='',readOnly=false,itemLabel=(k,p)=>({title:p.name,ammo:p.ammo}),renderBag}={}){
 const chosen=model.lines?.length>0||Object.keys(model.items).length>0;
 const tools=`<div class="row"><div><h2>${ui("Lista de la operación")}</h2><p class="muted">${esc(factionName)}${readOnly?ui(" · Sin guardar como proyecto"):''}</p></div><div class="actions calc-actions">${chosen?button(ui("Vaciar lista"),'calc-reset','subtle'):''}${button(ui("Añadir a la calculadora"),'calc-add','primary')}</div></div>`;
 if(!chosen){
  root.innerHTML=header+`<section class="panel calc-start">${tools}<div class="calc-empty"><p>${ui("Añade lo que vayas a fabricar: un cañón, varios palés de munición, uniformes o material de logística.")}</p></div></section>`;
  return;
 }
 const result=operationPlan(model);
 const repeated=new Set(result.products.filter((x,i,rows)=>rows.findIndex(y=>y.id===x.id)!==i).map(x=>x.id));
 const chassisName=(p,id)=>itemLabel(id,p).canonical||p.name;
 const chassisTotal=chassisUses(result,chassisName);
 const shownCosts=inputs=>Object.entries(inputs).map(([id,n])=>`${fmt(n)} ${shownMaterial(id)}`).join(' + ');
 const mpfHint=chassisTotal.mpf.length?`<div class="calc-chassis-mpf warn"><p><b aria-hidden="true">!</b> <strong>${ui("Compara el coste por cajas en la fábrica de producción en masa (MPF).")}</strong> ${ui('El cálculo cuenta los chasis de uno en uno.')}</p><ul>${chassisTotal.mpf.map(x=>`<li><strong>${fmt(x.count)} × ${inlineItemName(x.name,x.name)}:</strong> ${esc(shownCosts(x.individualInputs))} ${inlineSiteName(ui(chassisSitePhrase(x.site)),x.site)}; MPF: ${esc(shownCosts(x.mpfInputs))} por ${fmt(x.produced)}. ${ui('Mínimo: {minimum} cajas de {size}.',{minimum:fmt(x.minCrates),size:fmt(x.crateSize)})}${x.count<x.produced?ui(' Sobrarían {number}.',{number:fmt(x.produced-x.count)}):''}</li>`).join('')}</ul></div>`:'';
 const fullLabel=(id,p)=>{const {title,ammo,canonical}=itemLabel(id,p);return `${inlineItemName(title,canonical||p.name)}${ammo?` <span class="calc-caliber">${esc(ammo)}</span>`:''}`;};
 const formatOrders=x=>x.orders?.length?` · ${x.orders.map(o=>`${fmt(o.count)} × ${ui('{number} cajas',{number:o.crates})}`).join(' + ')}`:'';
 const currentLines=result.products.map(x=>{
  const p=products[x.id],known=productRoute(x.id,x.routeId),lineId=x.lineId??x.id;
  const qualifier=repeated.has(x.id)?` · ${x.routeName}`:'';
  const localRoutes=displayedRoutes(p);
  const pack=packaging(p,x.id,x.requested);
  const base=x.chassis?.[0];
  const baseName=base&&(base.id?itemLabel(base.id,products[base.id]).canonical||base.name:base.name);
  const advice=cityRouteAdvice(x.id,x.requested,known.id);
  const adviceId=`calc-advice-${lineId}`;
  const adviceText=advice?.reason==='minimum'?ui('Mejor Factory: la MPF requiere {number} cajas como mínimo',{number:advice.minimum}):
    advice?.route==='mpf'?ui("La MPF usa menos materiales"):ui("La Factory usa menos materiales");
  const difference=Object.entries(advice?.savings||{}).map(([k,n])=>`${fmt(n)} ${shownMaterial(k)}`).join(' + ');
  return `<div class="calc-line line"><div><strong>${fullLabel(x.id,p)}</strong><small class="calc-secondary">${inlineSiteName(ui(x.site),x.site)} · ${machineTime(x.minutes)}${formatOrders(x)}${pack?` · ${esc(pack)}`:''}</small>${base?`<small class="${base.unpriced?'warn':'calc-secondary'}">${base.unpriced?ui("Chasis sin coste verificado"):ui("Incluye chasis")}: ${fmt(base.requested)} × ${inlineItemName(baseName,baseName)}</small>`:''}</div>
  ${localRoutes.length>1?`<label class="field calc-route"><span class="calc-route-heading"><span>${ui("Dónde fabricar")}</span>${advice?`<span id="${esc(adviceId)}" class="calc-route-advice"${difference?` title="${esc(ui("Ahorro: ")+difference)}"`:''}><b aria-hidden="true">!</b> ${esc(adviceText)}</span>`:''}</span><select data-change="production-route" data-k="${esc(lineId)}" aria-label="${esc(ui('Dónde fabricar {name}',{name:p.name+qualifier}))}"${advice?` aria-describedby="${esc(adviceId)}"`:''}>${localRoutes.map(r=>`<option value="${esc(r.id)}"${r.id===known.id?' selected':''}>${esc(ui(r.name||r.site))}</option>`).join('')}</select></label>`:''}
  <label class="field calc-qty"><span>${esc(ui(p.unit||'Unidades'))}</span><input aria-label="${esc(ui('Cantidad de {name}',{name:p.name+qualifier}))}" type="number" min="1" max="${MAX_OPERATION_UNITS}" inputmode="numeric" value="${x.requested}" data-change="itemqty" data-k="${esc(lineId)}"></label>${button(ui("Quitar"),'remove-item','subtle',`data-k="${esc(lineId)}" aria-label="${esc(ui('Quitar {name}',{name:p.name+qualifier}))}"`)}</div>`;
 }).join('');
 const details=result.products.map(x=>{
  const p=products[x.id], lineId=x.lineId??x.id;
  const breakdown=operationPlan({...model,items:{[x.id]:x.requested},
    lines:x.lineId?[{id:lineId,productId:x.id,quantity:x.requested,routeId:x.routeId}]:[]});
  const extra=x.produced-x.requested;
  const makeSteps=breakdown.steps.filter(s=>!['product','chassis'].includes(s.kind));
  const chassisRows=(rows=[])=>rows.map(base=>{
   if(base.unpriced)return `<li class="warn">${fmt(base.requested)} × ${esc(base.name)} · ${ui('Sin receta verificada; su coste no está incluido.')}</li>`;
   const name=itemLabel(base.id,products[base.id]).canonical||base.name;
   const costs=Object.entries(base.inputs).map(([k,n])=>`${fmt(n)} ${shownMaterial(k)}`).join(' + ');
   return `${chassisRows(base.chassis)}<li><strong>${fmt(base.requested)} × ${inlineItemName(name,name)}</strong> · ${inlineSiteName(ui(base.site),base.site)}${costs?' · '+esc(costs):''}${base.minutes!=null?' · '+machineTime(base.minutes):''}</li>`;
  }).join('');
  const chassis=chassisRows(x.chassis);
  return `<details class="calc-detail" data-calc-detail="${esc(lineId)}"${model.expanded.has(lineId)?' open':''}>
 <summary><span>${fullLabel(x.id,p)}${repeated.has(x.id)?` <small>${esc(ui(x.routeName))}</small>`:""}</span><strong>${qtyLabel(p,x.requested)}</strong></summary>
 <p class="muted">${inlineSiteName(ui(x.site),x.site)} · ${machineTime(x.minutes)}${ui(' de máquina')}${x.orders?.length?formatOrders(x)+ui(' · descuento medio por pedido: ')+x.orders.map(o=>fmt(o.discount)+' %').join(' / ')+ui(' · tiempo base sin cola'):/refinería/i.test(x.site)?'':` · ${fmt(x.batches)} ${ui(x.batches===1?'tanda':'tandas')}`}${x.mw?` · ${fmt(x.mw)} MW`:''}${extra?ui(' · salen {quantity} ({extra} de más)',{quantity:qtyLabel(p,x.produced),extra:x.unit==='L'?qtyLabel(p,extra):fmt(extra)}) :''}.</p>
 ${chassis?`<div class="calc-chassis"><h3>${ui("Vehículo base (chasis)")}</h3><ul>${chassis}</ul></div>`:''}
 <div class="calc-split"><div><h3>${ui("Materiales para fabricar")}</h3>${renderBag(breakdown.direct,false,chassisUses(breakdown,chassisName).byMaterial)}</div><div><h3>${ui("Recursos desde cero")}</h3>${renderBag(breakdown.raw,true)}</div></div>
 ${makeSteps.length?`<p class="calc-prep"><small><strong>${ui("Preparación previa:")}</strong> ${makeSteps.map(s=>`${inlineItemName(s.outputName||s.name,s.id)}${ui(' en ')}${inlineSiteName(ui(s.site),s.site)} (${machineTime(s.minutes)})`).join(' · ')}.</small></p>`:''}</details>`;
 }).join('');
 const active=new Set([...Object.keys(result.direct),...result.steps.filter(x=>!['product','chassis'].includes(x.kind)).map(x=>x.id)]);
 const selectedChoices=operationChoices(model);
 const recipeRows=Object.entries(recipes).filter(([k,list])=>active.has(k)&&list.length>1).map(([k,list])=>`<label class="field"><span>${inlineItemName(shownMaterial(k),k)}</span><select data-change="recipe" data-k="${esc(k)}">${list.map(r=>`<option value="${esc(r.id)}"${(selectedChoices[k]||list[0].id)===r.id?' selected':''}>${esc(materialRouteName(r).split(' · ').map(piece=>ui(piece)).join(' · '))}</option>`).join('')}</select></label>`).join('');
 root.innerHTML=header+`<div class="calc-layout"><div class="stack calc-main">
 <section class="panel">${tools}${currentLines}</section>
 <section class="panel"><div class="row"><div><div class="kicker">${ui("Toda la lista")}</div><h2>${ui("Total de la operación")}</h2></div><div class="calc-tabs" role="group" aria-label="${ui("Ver total como")}">${button(ui("Ya procesado"),'calc-tab','subtle',`data-k="direct" aria-pressed="${model.tab==='direct'}"`)}${button(ui("Desde cero"),'calc-tab','subtle',`data-k="raw" aria-pressed="${model.tab==='raw'}"`)}</div></div>
 <p class="muted">${model.tab==='raw'?ui("Recursos brutos y materiales que necesitas conseguir para fabricar desde cero."):ui("Materiales y componentes listos para fabricar con las recetas elegidas.")}</p>
 ${mpfHint}
 ${renderBag(model.tab==='raw'?result.raw:result.direct,true,model.tab==='direct'?chassisTotal.byMaterial:undefined)}
 ${recipeRows?`<details class="calc-detail calc-routes" data-calc-detail="material-routes"${model.expanded.has('material-routes')?' open':''}><summary>${ui("Dónde preparar los materiales")}</summary><p class="muted">${ui("Solo aparecen materiales con varias recetas. La fábrica de cada ítem se elige arriba.")}</p><div class="fields">${recipeRows}</div></details>`:''}
 </section></div>
 <aside class="panel calc-breakdown"><h2>${ui("Desglose por ítem")}</h2><p class="muted">${ui("Abre un ítem para ver su coste, dónde se fabrica y cuánto tarda. El total combina las tandas de materiales que se pueden fabricar juntas.")}</p>${details}${!readOnly?`<div class="actions calc-save-summary">${button(ui("Guardar como proyecto"),'save-project','subtle')}<small>${ui("Crea un proyecto con todos los ítems de la lista.")}</small></div>`:''}</aside>
 </div>`;
}
