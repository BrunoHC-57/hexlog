import {materials,products} from './catalog.mjs';
import {plan} from './core.mjs';
import {operationGroups,addOperationLine,makeOperation} from './calculator.mjs?v=0.1.87';
import {toQuantity} from './project-tools.mjs';

export const IDEA_MATERIAL_LIMIT=100000000;
export function makeIdeaBudgets(){
 const scopes=new Map();
 return {
  forScope(faction,war){
   const key=faction+':'+war;
   if(!scopes.has(key))scopes.set(key,{materials:Object.create(null),showNear:false,visible:12});
   return scopes.get(key);
  }
 };
}
export function setIdeaMaterial(budget,key,quantity,inputUnit='native'){
 if(!Object.hasOwn(materials,key))throw Error('Selecciona un material válido.');
 const n=quantity===''||quantity==null?NaN:Number(quantity);
 if(!Number.isSafeInteger(n)||n<0||n>IDEA_MATERIAL_LIMIT)throw Error('Introduce un número entero entre 0 y 100.000.000.');
 const total=n===0?0:toQuantity(key,n,inputUnit);
 if(total>IDEA_MATERIAL_LIMIT)throw Error('La cantidad convertida supera 100.000.000 unidades.');
 if(total===0)delete budget.materials[key];
 else budget.materials[key]=total;
 budget.visible=12;
 return total;
}
const entriesByFaction=new Map();
export function ideaEntries(faction){
 if(!entriesByFaction.has(faction))entriesByFaction.set(faction,operationGroups(faction).flatMap(group=>group.entries));
 return entriesByFaction.get(faction);
}
export function assessIdea(key,stock,{sites={},knownTech={}}={}){
 const product=products[key];
 const bill=plan({[key]:1},{},stock,{},{includeChassis:true});
 const materialSteps=bill.steps.filter(s=>!s.kind);
 const costUnknown=bill.products.some(function incomplete(p){return p.unpriced||p.chassis?.some(incomplete);});
 const missingSites=[...new Set(bill.steps.map(s=>s.site).filter(s=>s&&sites[s]!==true))];
 const missingTech=[...new Set(bill.steps.filter(s=>s.kind).map(s=>products[s.id]?.tech).filter(t=>t&&knownTech[t]!==true))];
 const missing=Object.entries(bill.missing);
 const covered=!costUnknown&&!missing.length;
 const status=costUnknown?'unverified':missing.length?'missing':missingSites.length||missingTech.length?'unconfirmed':materialSteps.length?'processing':'ready';
 const rank={ready:0,processing:1,unconfirmed:2,missing:3,unverified:4}[status];
 const score=bill.shopping.reduce((n,r)=>n+(r.loads??1)+(r.id==='rareAlloys'?r.quantity*3:0),0);
 return {key,product,bill,covered,status,rank,score,missing,missingSites,missingTech,relevant:Object.keys(bill.used).length>0};
}
export function suggestIdeas(faction,budget,access){
 if(!Object.keys(budget.materials).length)return [];
 return ideaEntries(faction).map(([key])=>assessIdea(key,budget.materials,access))
  .filter(idea=>idea.relevant&&(idea.covered||budget.showNear))
  .sort((a,b)=>a.rank-b.rank||a.missing.length-b.missing.length||a.score-b.score);
}
// Try the line on a clean replacement before resetting the real draft;
// an invalid candidate or an over-limit sum cannot cause data loss.
export function openIdeaCalculation(drafts,faction,key,{replace=false}={}){
 if(!ideaEntries(faction).some(([candidate])=>candidate===key))throw Error('La receta no pertenece a la facción activa.');
 const existing=drafts.forFaction(faction);
 if(!replace){addOperationLine(existing,key,1);return existing;}
 const replacement=makeOperation();
 addOperationLine(replacement,key,1);
 return Object.assign(drafts.reset(faction),replacement);
}
