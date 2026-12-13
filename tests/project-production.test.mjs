import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderProjectProduction} from '../project-production.mjs';
import {makeOperation,addOperationLine,operationProjectFields} from '../calculator.mjs';
import {plan} from '../core.mjs';

test('saved projects show separate lines for the same item made at different sites',()=>{
 const draft=makeOperation();
 addOperationLine(draft,'ammo120',120,'town');
 addOperationLine(draft,'ammo120',60,'large-shell');
 const p=operationProjectFields(draft);
 const data=plan(p.items,p.choices,{},p.productChoices,{includeChassis:true,lines:p.productionLines});
 const html=renderProjectProduction(data.products,{label:()=>'<120 mm>'});
 assert.equal((html.match(/class="project-production-row"/g)||[]).length,2);
 for(const site of new Set(data.products.map(x=>x.site)))assert.ok(html.includes(site));
 assert.ok(html.includes('&lt;120 mm&gt;'));
 assert.ok(html.includes('120 ud.'));
 assert.ok(html.includes('60 ud.'));
});
test('shows surplus when a batch creates more than requested and does not add chassis rows',()=>{
 const html=renderProjectProduction([{id:'goal',requested:2,produced:20,site:'Factory',chassis:[{id:'base',requested:2}]}],{open:true});
 assert.match(html,/project-production" open/);
 assert.match(html,/2 solicitadas/);
 assert.match(html,/Salen 20 \(\+18\)/);
 assert.ok(!html.includes('base'));
 assert.equal(renderProjectProduction([]),'');
});
