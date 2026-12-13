import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fabricationGroups,farmGroups,fabricationOrder,projectPickerEligible} from '../catalog-groups.mjs';
import {products} from '../catalog.mjs';

test('lista de fabricación prioriza barcos, tanques, aviones y trenes',()=>{
 const p=(name,faction,projectGroup,site)=>({name,faction,projectGroup,site});
 const sample={
  tren:p('Tren','common','large-trains'),
  otro:p('Terrestre','colonial','small-other','Motor Pool'),
  aire:p('Avión','colonial','large-aircraft'),
  tanque:p('Tanque','colonial','large-tanks'),
  barco:p('Barco','colonial','dry-dock'),
  warden:p('Barco del otro bando','warden','dry-dock'),
  cohete:p('Cohete','colonial','small-rockets','Battery Line'),
  upgrade:p('Mejora','colonial','small-tanks','Tank Factory')
 };
 const groups=fabricationGroups('colonial',sample);
 assert.deepEqual(groups.map(g=>g.id),['dry-dock','large-tanks','large-aircraft','large-trains','small-tank-factory','small-battery-line','small-motor-pool']);
 assert.deepEqual(groups[0].entries.map(([key])=>key),['barco']);
});
test('cada opción del catálogo aparece exactamente una vez en su facción',()=>{
 for(const faction of ['colonial','warden']){
  const result=fabricationGroups(faction).flatMap(g=>g.entries.map(([id])=>id));
  const expected=Object.entries(products).filter(([id,p])=>projectPickerEligible(id,p)&&(p.faction===faction||p.faction==='common')).map(([id])=>id);
  assert.deepEqual(result.toSorted(),expected.toSorted());
  assert.equal(new Set(result).size,result.length);
  assert.ok(fabricationOrder.some(([k])=>k==='large-rockets'));
 }
});
test('farmeo separa recursos, ciudad y facility, y no incluye piezas terminadas',()=>{
 const groups=farmGroups();
 assert.deepEqual(groups.map(g=>g.id),['resources','city','facility']);
 assert.deepEqual(groups[0].keys,['salvage','components','sulfur','coal','rareMetal','coke','petrol','diesel','heavyOil','enrichedOil','water']);
 for(const id of ['bmats','emats','hemats','rmats','gravel'])assert.ok(groups[1].keys.includes(id));
 for(const id of ['cmats','pcons','scons','a1','a2','a3','a4','a5','rareAlloys','shielding'])assert.ok(groups[2].keys.includes(id));
 assert.ok(!groups.flatMap(g=>g.keys).includes('smallEngineColonial'));
});

test('each Small Assembly Station modification has only recipes made there',()=>{
 const sites=['Tank Factory','Battery Line','Field Station','Weapons Platform','Motor Pool','Small Assembly Station · Base'];
 for(const faction of ['colonial','warden']){
  const groups=fabricationGroups(faction).filter(g=>g.id.startsWith('small-'));
  assert.deepEqual(groups.map(g=>g.label),sites);
  for(const g of groups)assert.ok(g.entries.every(([,p])=>g.label===p.site||g.label===p.site+' · Base'||g.label===p.site?.split(' · ').at(-1)));
 }
});

test('los trenes de Train Assembly preceden a los trenes de base',()=>{
 const groups=fabricationGroups('colonial');
 assert.ok(groups.findIndex(g=>g.id==='train-upgrade')<groups.findIndex(g=>g.id==='large-trains'));
});
