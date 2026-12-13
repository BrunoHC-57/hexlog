import {driveFingerprint,normalizedDriveData} from './drive-sync.mjs?v=0.1.95';
const kinds=['projects','depotPiles','depots','diary','queue'];
const pile=row=>[row.war,row.faction,row.location,row.stockpile,row.visibility];
const composite=(kind,row)=>kind==='depotPiles'?pile(row):kind==='depots'?[...pile(row),row.item,row.unit]:null;
function key(kind,row){
 const fields=composite(kind,row);
 if(fields)return 'key:'+JSON.stringify(fields);
 return typeof row.id==='string'&&row.id?'id:'+row.id:'record:'+driveFingerprint(row);
}
function comparison(kind,row){
 if(kind==='depots'){const {id,...rest}=row;return driveFingerprint(rest);}
 return driveFingerprint(row);
}
// An absent row is not a recorded deletion. Recover entries that still exist in at least one source.
export function planRecovery(sources){
 const groups=kinds.map(kind=>{
  const records=new Map();
  sources.forEach((source,index)=>{
   for(const row of source.data[kind]){
    const id=key(kind,row);
    const fp=comparison(kind,row);
    let options=records.get(id);
    if(!options){options=new Map();records.set(id,options);}
    let option=options.get(fp);
    if(!option){option={row,sources:[]};options.set(fp,option);}
    if(!option.sources.includes(index))option.sources.push(index);
   }
  });
  return {kind,records:[...records.values()].map(options=>[...options.values()])};
 });
 const conflicts=[];
 for(const group of groups){
  group.indices=group.records.map(options=>options.length===1?-1:conflicts.push({kind:group.kind,options})-1);
 }
 return {sources,groups,conflicts};
}
export function recover(plan,choices){
 return normalizedDriveData(Object.fromEntries(plan.groups.map(({kind,records,indices})=>[kind,records.map((options,i)=>{
  const selected=indices[i]<0?0:choices[indices[i]];
  if(!Number.isSafeInteger(selected)||selected<0||selected>=options.length)throw Error('missing_choice');
  return options[selected].row;
 })])));
}
