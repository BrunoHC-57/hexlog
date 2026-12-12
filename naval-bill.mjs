import {recipes} from './catalog.mjs';

export const navalPartIds=Object.freeze(['navalHull','navalPlating','navalTurbine']);
const navalSet=new Set(navalPartIds);

export function navalBill(direct,stock={},choices={}){
 const parts=[],total={},pending={},nonNaval={};
 for(const [k,n] of Object.entries(direct)){
  if(!navalSet.has(k))nonNaval[k]=n;
 }
 for(const id of navalPartIds){
  const needed=direct[id]||0;
  if(!needed)continue;
  const have=Math.min(needed,stock[id]||0),left=needed-have;
  const options=recipes[id]||[];
  const choice=choices[id], recipe=options.find(r=>r.id===choice)||options[0];
  const external=choice==='external';
  parts.push({id,needed,have,left,external});
  if(!recipe)continue;
  for(const [key,n] of Object.entries(recipe.inputs)){
   total[key]=(total[key]||0)+n*Math.ceil(needed/recipe.out);
   if(!external&&left)pending[key]=(pending[key]||0)+n*Math.ceil(left/recipe.out);
  }
 }
 return {parts,total,pending,nonNaval};
}
