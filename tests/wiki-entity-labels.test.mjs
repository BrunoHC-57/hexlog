import assert from 'node:assert/strict';
import test from 'node:test';
import {wikiEntityIndex, wikiDepositEntries, wikiEntityMetadata as metadata} from '../wiki-entity-labels.mjs';

test('admitted wiki labels are stable, sourced, avoid images and include verified release exceptions', () => {
  const values=Object.values(wikiEntityIndex);
  assert(values.length>650);
  assert.equal(new Set(values.map(row=>row.id)).size,values.length);
  assert(values.every(row=>row.source.startsWith('https://foxhole.wiki.gg/wiki/')&&!('imageRefs' in row)));
  assert.equal(metadata('vehicle:wiki:3718'),null); // obsolete Ronan Meteora
  assert.equal(metadata('item:wiki:1448'),null); // obsolete Crude Oil is distinct from Oil
  const siren=metadata('new-recipe',{wikiEntityId:'vehicle:AircraftTorpedoC'});
  assert.equal(siren.name,'Daimon eO-1 “Siren”');
  assert.equal(siren.kind,'vehicle');
  assert.equal(siren.faction,'colonial');
  assert.equal(siren.ammo,'Tenta Torpedo · 12,7 mm');
  assert.match(siren.statusSource,/update-68-release-notes$/);
  for(const id of ['vehicle:Motorcycle2IntelC','vehicle:Motorcycle2IntelW']) assert(metadata(id)?.statusSource);
});

test('ammunition reflects each mechanism, not the item calibre repeated as a weapon label', () => {
  assert.equal(metadata('weapon-1',{name:'“Dusk” ce.III',faction:'colonial'}).ammo,'7,92 mm');
  assert.equal(metadata('weapon-2',{name:'No.2 Loughcaster',faction:'warden'}).ammo,'7,62 mm');
  assert.equal(metadata('weapon-2',{name:'No.2 Loughcaster',faction:'colonial'}),null);
  const cannon=metadata('huberExalt');
  assert.equal(cannon.name,'Huber Exalt 150mm');
  assert.equal(cannon.displayName,'Huber Exalt');
  assert.equal(cannon.ammo,'150 mm');
  assert.equal(metadata('ammo120',{name:'120 mm'}).ammo,'');
  assert.equal(metadata('trident',{name:'AC-b Trident',faction:'colonial'}).shipRole,'Submarino');
});

test('localized aliases are exact; same-page different entities do not collide', () => {
  assert.equal(metadata('logGasMask').name,'Gas Mask');
  assert.equal(metadata('logGasFilter').name,'Gas Mask Filter');
  assert.equal(metadata('not-a-match',{name:'Different Mask',source:'https://foxhole.wiki.gg/wiki/Gas_Mask'}),null);
  assert.equal(metadata('not-a-match',{name:'Conqueror counterfeit',source:'https://foxhole.wiki.gg/wiki/Conqueror'}),null);
  assert.equal(metadata('crudeOil').name,'Oil');
  assert(wikiDepositEntries.some(row=>row.name==='Shipping Container'&&row.kind==='structure'));
  assert(wikiDepositEntries.some(row=>row.name==='No.2 Loughcaster'&&row.kind==='item'));
  assert(!wikiDepositEntries.some(row=>row.name==='Relic Base (Small)'));
});

