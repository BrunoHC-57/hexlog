import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,validate} from '../state.mjs';
import {products} from '../catalog.mjs';
import {plan} from '../core.mjs';
import {catalogPickerLabel} from '../picker-presentation.mjs';
import {addOperationLine,makeOperation,operationGroups,operationProjectFields,renderOperation} from '../calculator.mjs';
import {renderProjectProduction} from '../project-production.mjs';

test('Thunderbolt appears once for Colonial and never for Warden, without breaking old project IDs or route IDs',()=>{
  const results=faction=>operationGroups(faction).flatMap(g=>g.entries).filter(([id,p])=>catalogPickerLabel(id,p).title.includes('Thunderbolt'));
  assert.deepEqual(results('colonial').map(([id])=>id),['thunderbolt']);
  assert.deepEqual(results('warden'),[]);
  const legacy='extra-colonial-50-500-thunderbolt-cannon';
  for(const [route,qty] of [['verified-construction-yard',1],['city-mpf',9]]){
    const calc=makeOperation();
    addOperationLine(calc,legacy,qty,route);
    const state=initial();
    state.projects.push({name:'Proyecto antiguo',id:'legacy',war:'144',faction:'colonial',...operationProjectFields(calc)});
    const p=validate(JSON.parse(JSON.stringify(state))).projects[0];
    const currentRoute=route==='verified-construction-yard'?'construction-yard':route;
    assert.deepEqual(plan(p.items,p.choices,{},p.productChoices,{lines:p.productionLines}).direct,
       plan({thunderbolt:qty},{},{},{thunderbolt:currentRoute}).direct);
  }
  assert.ok(products[legacy]);
});

test('liquid unit stays L for 1, an exact batch, and surplus in Calculator and saved Projects',()=>{
  for(const [id,batch] of [['extra-common-diesel',100],['extra-common-petrol',50],['extra-common-heavy-oil',30],['extra-common-enriched-oil',30]]){
    for(const requested of [1,2,batch]){
      const calc=makeOperation();addOperationLine(calc,id,requested);
      const root={};renderOperation(root,calc,{renderBag:()=>''});
      assert.ok(root.innerHTML.includes('<strong>'+requested+' L</strong>'));
      if(requested<batch)assert.ok(root.innerHTML.includes('salen '+batch+' L ('+(batch-requested)+' L de más)'));
      const p=operationProjectFields(calc);
      const output=plan(p.items,p.choices,{},p.productChoices,{lines:p.productionLines});
      const html=renderProjectProduction(output.products);
      assert.ok(html.includes('<strong>'+requested+' L'+(requested<batch?' solicitados':'')+'</strong>'));
      if(requested<batch)assert.ok(html.includes('Salen '+batch+' L (+'+(batch-requested)+' L)'));
    }
  }
});
