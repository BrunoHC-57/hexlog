import test from 'node:test';
import assert from 'node:assert/strict';
import {products} from '../catalog.mjs';
import {chassisFor} from '../chassis.mjs';
import {plan,productRoute} from '../core.mjs';

// Foxhole Wiki Production tables independently checked on 2026-12-09.
// Chassis ID, upgrade IDs, garage material/cost, units per crate, public prices
// for 3/4/5 crates, source. The prices below are not derived from the app.
const matrix = [
  ["extra-warden-king-spire-mk-i",["jester","gallant"],"rmats",70,3,[504,630,735],"https://foxhole.wiki.gg/wiki/King_Spire_Mk._I"],
  ["extra-warden-devitt-mk-iii",["ironhide","devittMmr"],"rmats",120,3,[864,1080,1260],"https://foxhole.wiki.gg/wiki/Devitt_Mk._III"],
  ["extra-warden-gallagher-brigand-mk-i",["highwayman","outlaw","thornfall"],"rmats",150,3,[1080,1350,1575],"https://foxhole.wiki.gg/wiki/Brigant"],
  ["extra-warden-noble-widow-mk-xiv",["firebrand"],"rmats",160,3,[1152,1440,1680],"https://foxhole.wiki.gg/wiki/Widow"],
  ["extra-warden-silverhand-mk-iv",["chieftain","lordscar"],"rmats",160,3,[1152,1440,1680],"https://foxhole.wiki.gg/wiki/SvH"],
  ["extra-colonial-t12-actaeon-tankette",["vesta","ixion","deioneus"],"rmats",35,3,[251,314,366],"https://foxhole.wiki.gg/wiki/Acteon"],
  ["extra-colonial-85k-b-falchion",["spatha","talos"],"rmats",135,5,[971,1214,1416],"https://foxhole.wiki.gg/wiki/MPT"],
  ["extra-colonial-86k-a-bardiche",["ranseur"],"rmats",165,3,[1187,1484,1731],"https://foxhole.wiki.gg/wiki/86K-a_%E2%80%9CBardiche%E2%80%9D"],
  ["extra-colonial-h-5-hatchet",["pelekys","vulcan","kranesca"],"rmats",115,3,[827,1034,1206],"https://foxhole.wiki.gg/wiki/H-5"],
  ["extra-colonial-hc-2-scorpion",["ballista"],"rmats",100,3,[720,900,1050],"https://foxhole.wiki.gg/wiki/HC-2_%E2%80%9CScorpion%E2%80%9D"],
  ["extra-warden-niska-mk-i-gun-motor-carriage",["skycaller","blinder","scarTwin"],"rmats",60,3,[432,540,630],"https://foxhole.wiki.gg/wiki/Niska_Mk._I_Gun_Motor_Carriage"],
  ["extra-warden-o-brien-v-190-knave",["squire","freeman"],"rmats",40,3,[288,360,420],"https://foxhole.wiki.gg/wiki/O%27Brien_V.190_Knave"],
  ["hauler",["retiarius","sisyphus","speartip"],"bmats",100,3,[720,900,1050],"https://foxhole.wiki.gg/wiki/R-1_Hauler"],
  ["extra-warden-dunne-responder-3e",["dousingEngine"],"bmats",150,3,[1080,1350,1575],"https://foxhole.wiki.gg/wiki/Responder"],
  ["dunne",["landrunner","leatherback"],"bmats",100,3,[720,900,1050],"https://foxhole.wiki.gg/wiki/Dunne_Transport"],
  ["extra-warden-drummond-100a",["loscann","spitfire"],"rmats",10,3,[72,90,105],"https://foxhole.wiki.gg/wiki/Drummond_100a"],
  ["extra-warden-swallowtail-988-127-2",["duncansCoin"],"rmats",20,3,[144,180,210],"https://foxhole.wiki.gg/wiki/Swallowtail_988/127-2"],
  ["extra-warden-o-brien-v-110",["gravekeeper","highlander","wildJack"],"rmats",25,3,[179,224,261],"https://foxhole.wiki.gg/wiki/O%E2%80%99Brien_V.110"],
  ["extra-warden-collins-cannon-68mm",["rampart"],"rmats",20,3,[144,180,210],"https://foxhole.wiki.gg/wiki/Collins"],
  ["extra-common-bms-universal-assembly-rig",["fabricator"],"bmats",100,3,[720,900,1050],"https://foxhole.wiki.gg/wiki/Universal_assembly_rig"],
  ["extra-common-bms-packmule-flatbed",["stoneCamel"],"rmats",30,3,[216,270,315],"https://foxhole.wiki.gg/wiki/Flatbed_Truck"],
  ["extra-warden-balfour-wolfhound-40mm",["stockade"],"rmats",20,3,[144,180,210],"https://foxhole.wiki.gg/wiki/Balfour_Wolfhound_40mm"],
  ["extra-colonial-03mm-caster",["stinger"],"bmats",85,3,[611,764,891],"https://foxhole.wiki.gg/wiki/Caster"],
  ["extra-colonial-r-12-salus-ambulance",["salva"],"bmats",150,3,[1080,1350,1575],"https://foxhole.wiki.gg/wiki/Salus"],
  ["extra-colonial-g40-sagittarii",["cestus"],"rmats",20,3,[144,180,210],"https://foxhole.wiki.gg/wiki/Sagittarii"],
  ["extra-colonial-t3-xiphos",["percutio","gemini"],"rmats",25,3,[179,224,261],"https://foxhole.wiki.gg/wiki/T3"],
  ["extra-colonial-uv-05a-argonaut",["icarus","odyssey"],"rmats",10,3,[72,90,105],"https://foxhole.wiki.gg/wiki/Argo"],
  ["extra-colonial-hh-a-javelin",["hoplite","peltast"],"rmats",55,3,[395,494,576],"https://foxhole.wiki.gg/wiki/Javelin"],
  ["extra-colonial-aa-2-battering-ram",["smelter","stygianBolt"],"rmats",20,3,[144,180,210],"https://foxhole.wiki.gg/wiki/AA-2_Battering_Ram"],
  ["extra-colonial-ab-8-acheron",["doru"],"rmats",20,3,[144,180,210],"https://foxhole.wiki.gg/wiki/AB-8_Acheron"],
  ["extra-colonial-30-250-tisiphone-field-cannon",["alekto"],"rmats",35,3,[251,314,366],"https://foxhole.wiki.gg/wiki/30-250_%E2%80%9CTisiphone%E2%80%9D_Field_Cannon"],
];

test('every chassis-linked catalogue upgrade resolves to its exact audited base',()=>{
  const included=new Set();
  for(const [chassis,ids] of matrix) for(const id of ids){
    assert.equal(chassisFor(id),chassis,id);
    included.add(id);
  }
  for(const [id,p] of Object.entries(products)) if(p.baseVehicle) assert.ok(included.has(id),'Chassis needs audit: '+id);
});

test('all chassis match garage cost, MPF crate size/min and three published order prices',()=>{
  for(const [id,,material,garageCost,crateSize,costs,source] of matrix){
    const garage=productRoute(id);
    assert.ok(['Garage','Garaje'].includes(garage.site),source);
    assert.equal(garage.output,1,source);
    assert.deepEqual(garage.inputs,{[material]:garageCost},source);
    const mpf=productRoute(id,'city-mpf');
    assert.equal(mpf.output,crateSize,source);
    assert.deepEqual(mpf.mpf,{min:3,max:5},source);
    for(let i=0;i<costs.length;i++){
      const crates=i+3, units=crates*crateSize;
      const result=plan({[id]:i===0?1:units},{},{},{[id]:'city-mpf'});
      assert.equal(result.products[0].produced,units,source);
      assert.equal(result.products[0].crates,crates,source);
      assert.equal(result.direct[material],costs[i],source);
    }
  }
});

test('Falchion keeps four separate facts: individual cost, MPF discount base, units per crate, MPF machine time',()=>{
  const id='extra-colonial-85k-b-falchion';
  assert.equal(productRoute(id).inputs.rmats,135);
  const mpf=productRoute(id,'city-mpf');
  assert.equal(mpf.output,5);
  assert.equal(mpf.inputs.rmats,405);
  assert.equal(mpf.minutes*60,6750);
});
