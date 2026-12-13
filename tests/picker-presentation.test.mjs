import {test} from 'node:test';
import assert from 'node:assert/strict';
import {catalogPickerLabel,depotCatalogue,materialPickerName} from '../picker-presentation.mjs';
import {products,materials} from '../catalog.mjs';
import {fabricationGroups} from '../catalog-groups.mjs';

test('aplica nombre original, calibre aparte y sufijo naval sin duplicar etiquetas',()=>{
 const label=k=>catalogPickerLabel(k,products[k]);
 assert.equal(label('cityDuskCeIII').canonical,'“Dusk” ce.III');
 assert.equal(label('cityDuskCeIII').ammo,'7,92 mm');
 assert(!label('cityDuskCeIII').title.includes('7,92'));
 assert.equal(label('huberExalt').title,'Huber Exalt');
 assert.equal(label('huberExalt').ammo,'150 mm');
 assert.match(label('trident').title,/Trident.* · Submarino$/);
 assert.match(label('conqueror').title,/ · Destructor$/);
 assert.equal(label('trident').ammo,'');
 assert.equal(label('ammo150').ammo,'');
 assert.equal(materialPickerName('salvage',materials.salvage),'Chatarra · Salvage');
});
test('proyectos permite vehículos documentados, no munición, y mantiene su facción',()=>{
 const colonial=fabricationGroups('colonial').flatMap(g=>g.entries.map(([id])=>id));
 const warden=fabricationGroups('warden').flatMap(g=>g.entries.map(([id])=>id));
 assert(colonial.includes('koronides'));
 assert(!warden.includes('koronides'));
 assert(!colonial.includes('ammo150'));
 assert(colonial.some(id=>id.startsWith('extra-')&&/Falchion/.test(products[id].name)));
});
test('depósitos tiene nombres del catálogo sin sugerir objetos retirados',()=>{
 const entries=depotCatalogue(materials,products);
 assert(entries.some(p=>p.name==='Gas Mask'&&p.alias.includes('Máscara de gas')));
 assert(entries.some(p=>p.name==='“Dusk” ce.III'&&p.ammo==='7,92 mm'));
 assert(!entries.some(p=>p.name==='Research Part'||p.name==='Campsite'));
 assert.equal(entries.filter(p=>p.name==='Gas Mask').length,1);
});
