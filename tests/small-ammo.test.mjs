import test from 'node:test';
import assert from 'node:assert/strict';
import {variantProducts} from '../catalog-variants.mjs';
import {smallAmmo,smallAmmoSources} from '../roles-small-ammo.mjs';

test('la munición solo se asigna a variantes reales con armas montadas', ()=>{
  for (const [id,label] of Object.entries(smallAmmo)) {
    assert.ok(Object.hasOwn(variantProducts,id),id);
    assert.ok(label.length>0 && label.length<55,id);
    assert.ok(smallAmmoSources.includes(variantProducts[id].source));
  }
  for(const id of ['dousingEngine','salva','landrunner','leatherback','loscann','cliffwrest','augurRelay','fabricator','scrapHauler','stoneCamel','sisyphus','odyssey','hoplite','taurineRigger','oracle']) {
    assert.equal(smallAmmo[id],undefined,id);
  }
  assert.ok(Object.keys(smallAmmo).length>=50);
});

test('distingue cohetes, variantes de mortero y calibres múltiples',()=>{
  assert.equal(smallAmmo.skycaller,'4C-Fire Rocket');
  assert.equal(smallAmmo.hadesNet,'3C-High Explosive Rocket');
  assert.equal(smallAmmo.jester,'Shatter Missile');
  assert.equal(smallAmmo.squire,'3C-High Explosive Rocket');
  assert.equal(smallAmmo.outlaw,'40 mm + 7,92 mm');
  assert.equal(smallAmmo.percutio,'14,5 mm');
  assert.match(smallAmmo.peltast,/incendiaria/);
  assert.notEqual(smallAmmo.alekto,smallAmmo.ballista);
});
