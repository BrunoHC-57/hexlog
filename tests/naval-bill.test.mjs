import {test} from 'node:test';
import assert from 'node:assert/strict';
import {plan} from '../core.mjs';
import {navalBill} from '../naval-bill.mjs';

test('Conqueror aggregates the ingredients of 12 hull segments and 12 plating pieces',()=>{
 const direct=plan({conqueror:1}).direct;
 const b=navalBill(direct);
 assert.deepEqual(b.parts.map(p=>[p.id,p.needed]),[['navalHull',12],['navalPlating',12]]);
 assert.deepEqual(b.total,{pcons:720,a1:24,a2:24,a4:120,rareAlloys:48,shielding:60,cmats:24});
 assert.deepEqual(b.pending,b.total);
});
test('marking off one completed hull reduces only the pending bill, and mixed products stay visible',()=>{
 const direct=plan({conqueror:1,siren:1}).direct,b=navalBill(direct,{navalHull:1});
 assert.equal(b.parts[0].have,1);assert.equal(b.parts[0].left,11);
 assert.equal(b.total.pcons,720);assert.equal(b.pending.pcons,660);
 assert.equal(b.pending.shielding,56);
 assert.equal(b.nonNaval.smallEngineColonial,2);
});
test('Titan includes turbines; externally acquired parts stay in nominal but not pending bill',()=>{
 const direct=plan({titan:1}).direct;
 const b=navalBill(direct,{navalTurbine:1},{navalHull:'external'});
 assert.equal(b.parts.find(p=>p.id==='navalTurbine').needed,4);
 assert.equal(b.total.a5,80);assert.equal(b.pending.a5,60);
 assert.equal(b.total.rareAlloys,160);assert.equal(b.pending.rareAlloys,60);
 assert.equal(b.pending.pcons,undefined);
});
