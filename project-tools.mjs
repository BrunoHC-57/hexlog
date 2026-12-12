import {materials} from './catalog.mjs';
import {cargo,plan,materialRecipe} from './core.mjs';
import {projectRecorded,recordProjectMaterial} from './state.mjs';

export const isFarmMaterial=k=>Object.hasOwn(materials,k)&&!['Piezas de avión','Piezas navales','Vehículos base'].includes(materials[k].group)&&!materials[k].projectOnly;
export function projectMaterials(project,result){
 const farm=!Object.keys(project.items).length;
 if(farm)return {gather:Object.keys(project.target),processed:[]};
 const gather=[...new Set([...Object.keys(result.raw),...Object.keys(result.missing)])];
 const fromStart=plan(project.items,project.choices||{}, {},project.productChoices||{},{includeChassis:project.includeChassis===true,lines:project.productionLines});
 const processed=[...new Set([...Object.keys(result.direct),...fromStart.steps.filter(s=>!['product','chassis'].includes(s.kind)).map(s=>s.id),...gather.filter(k=>materials[k]?.group==='Refinados'||materials[k]?.group==='Materiales de facility')])];
 return {gather,processed};
}
export function packedLiquid(key,liters){
 const c=cargo(key,liters);
 if(!c.canister)return null;
 return { per:c.canister, full:Math.floor(liters/c.canister), partial:liters%c.canister, wholeToCarry:Math.ceil(liters/c.canister) };
}
export function toQuantity(key,amount,inputUnit='native'){
 if(!Object.hasOwn(materials,key)||!Number.isSafeInteger(amount)||amount<1)throw Error('Introduce una cantidad entera mayor que cero.');
 const c=cargo(key,0);
 const factor=inputUnit==='canister'?c.canister:1;
 if(!factor)throw Error('Este material no se mide en bidones.');
 const total=amount*factor;
 if(!Number.isSafeInteger(total)||total>1e8)throw Error('Cantidad fuera de rango.');
 return total;
}

// Move materials already recorded on this project through its selected recipe.
// Count only immediate ingredients; lower stages have their own conversion.
export function projectConversion(project,key,batches=1){
 const recipe=materialRecipe(key,project.choices||{});
 if(!recipe)throw Error('Este material no tiene una receta de fabricación seleccionada.');
 if(!Number.isSafeInteger(batches)||batches<1||batches>1e8)throw Error('Introduce un número entero de tandas mayor que cero.');
 const output=batches*recipe.out;
 const inputs=Object.fromEntries(Object.entries(recipe.inputs).map(([id,n])=>[id,n*batches]));
 if(!Number.isSafeInteger(output)||output<1||output>1e9||Object.values(inputs).some(n=>!Number.isSafeInteger(n)||n<1||n>1e9))
  throw Error('Cantidad fuera de rango.');
 return {output,inputs,recipe};
}
export function convertProjectMaterial(project,key,batches){
 if(project.done)throw Error('Este proyecto ya está terminado.');
 const move=projectConversion(project,key,batches);
 const recorded=projectRecorded(project);
 for(const [id,n] of Object.entries(move.inputs)){
  if((recorded[id]||0)<n)throw Error(`Faltan ingredientes anotados en este proyecto: ${materials[id].name}.`);
  if(recorded[id]===n)delete recorded[id];else recorded[id]-=n;
 }
 const next={materials:recorded};
 recordProjectMaterial(next,key,move.output);
 project.materials=next.materials;
 return move;
}
