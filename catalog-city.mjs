// Foxhole 1.68 · all city Factory rows from the Foxhole Wiki Production Cargo table.
// Fields per row: stable ID, name, faction, city queue, units per crate, Factory seconds,
// undiscounted crate ingredients, verified MPF seconds per crate (0 if unavailable), optional Wiki page title.
// Only factual recipe fields used; no game assets or descriptions.
import {mpfRoute} from './mpf.mjs';

export const cityCatalogSources = [
 'https://foxhole.wiki.gg/wiki/Factory',
 'https://foxhole.wiki.gg/wiki/Template:Production',
 'https://foxhole.wiki.gg/wiki/Mass_Production_Factory',
];
const factionName={B:'common',W:'warden',C:'colonial'};
const categoryName={S:'Small Arms',H:'Heavy Arms',A:'Heavy Ammunition',U:'Utility',M:'Medical',R:'Resources',C:'Uniforms'};
const rows=[
 ["city44Mag",".44 Mag","B","S",40,40.0,{"bmats":40},400],
 ["cityDuskCeIII","“Dusk” ce.III","C","S",20,80.0,{"rmats":15},800],
 ["cityLionclawMcVIII","“Lionclaw” mc.VIII","C","S",20,80.0,{"bmats":120},800],
 ["cityMoltenWindVIIAmmo","“Molten Wind” v.II Ammo","C","U",10,100.0,{"bmats":160,"hemats":20},0],
 ["cityMoltenWindVIIFlameTorch","“Molten Wind” v.II Flame Torch","C","H",10,50.0,{"bmats":185,"rmats":25},500],
 ["cityThePitchGunMcV","“The Pitch Gun” mc.V","C","S",20,80.0,{"bmats":80},800],
 ["cityTyphonRaXII","“Typhon” ra.XII","C","H",5,125.0,{"bmats":100,"rmats":5},1250],
 ["ammo127","12.7mm","B","S",20,70.0,{"bmats":100},700],
 ["ammo120","120mm","B","A",5,55.0,{"bmats":120,"hemats":10},550],
 ["city145mm","14.5mm","B","H",10,100.0,{"bmats":100},1000],
 ["ammo150","150mm","B","A",5,65.0,{"bmats":120,"hemats":60},650],
 ["ammo20","20mm","B","A",5,55.0,{"bmats":120},550],
 ["city250mmFuryShell","250mm “Fury” Shell","B","A",5,250.0,{"bmats":250,"hemats":200},2500],
 ["ammo250Purity","250mm “Purity” Shell","B","A",5,150.0,{"bmats":120,"hemats":100},1500],
 ["ammo30","30mm","B","H",20,100.0,{"bmats":80,"emats":40},1000],
 ["ammo40","40mm","B","A",20,200.0,{"bmats":160,"emats":240},2000],
 ["ammo68","68mm","B","A",20,200.0,{"bmats":120,"emats":240},2000],
 ["city762mm","7.62mm","B","S",40,50.0,{"bmats":80},500],
 ["city792mm","7.92mm","B","S",30,60.0,{"bmats":120},600],
 ["city8mm","8mm","B","S",40,20.0,{"bmats":40},200],
 ["ammo950","950-70b Anti-Aircraft Shell","B","A",5,65.0,{"bmats":100,"hemats":15},650],
 ["city9mm","9mm","B","S",40,50.0,{"bmats":80},500],
 ["cityA3HarpaFragmentationGrenade","A3 Harpa Fragmentation Grenade","W","S",20,100.0,{"bmats":100,"emats":40},1000],
 ["cityAaltoStormRifle24","Aalto Storm Rifle 24","W","S",20,80.0,{"rmats":15},800],
 ["cityAbsolAntiAircraftRounds","Absol Anti-Aircraft Rounds","B","A",5,55.0,{"bmats":150,"emats":160},550],
 ["cityAirRaidSiren","Air Raid Siren","B","U",5,75.0,{"bmats":150},0],
 ["cityAlligatorCharge","Alligator Charge","W","U",5,100.0,{"bmats":100,"emats":80},0],
 ["cityAntiTankStickyBomb","Anti-Tank Sticky Bomb","B","H",10,75.0,{"bmats":50,"emats":100},750],
 ["cityAPRPG","AP⧸RPG","B","H",15,100.0,{"bmats":60,"emats":150},1000],
 ["cityARCRPG","ARC⧸RPG","B","H",15,100.0,{"bmats":60,"emats":150},1000],
 ["cityArgentiRIIRifle","Argenti r.II Rifle","C","S",20,70.0,{"bmats":100},700],
 ["cityB2VarsiAntiTankGrenade","B2 Varsi Anti-Tank Grenade","W","H",20,80.0,{"bmats":95,"emats":125},800],
 ["cityBandages","Bandages","B","M",50,40.0,{"bmats":80},0],
 ["cityBane45","Bane 45","C","H",5,125.0,{"bmats":150,"rmats":40},1250],
 ["cityBarbedWire","Barbed Wire","B","U",5,15.0,{"bmats":15},0,"Barbed Wire (Material)"],
 ["cityBF5WhiteAshFlaskGrenade","BF5 White Ash Flask Grenade","W","H",10,75.0,{"bmats":100,"emats":80},750],
 ["logBinoculars","Binoculars","B","U",5,50.0,{"bmats":75},0],
 ["cityBlakerow871","Blakerow 871","W","S",20,80.0,{"bmats":140},800],
 ["cityBloodPlasma","Blood Plasma","B","M",50,40.0,{"bmats":80},0],
 ["cityBomastoneGrenade","Bomastone Grenade","C","S",25,100.0,{"bmats":100,"emats":40},1000],
 ["cityBonesawMK3","Bonesaw MK.3","W","H",5,50.0,{"bmats":100,"rmats":25},500],
 ["cityBookerStormRifleModel838","Booker Storm Rifle Model 838","W","S",20,80.0,{"rmats":15},800],
 ["cityBuckhornCCQ18","Buckhorn CCQ-18","B","U",20,30.0,{"bmats":40},0],
 ["cityBuckshot","Buckshot","B","S",40,50.0,{"bmats":80},500],
 ["cityCaoivishParka","Caoivish Parka","W","C",15,90.0,{"bmats":100},900],
 ["cityCarnyxAntiTankRocketLauncher","Carnyx Anti-Tank Rocket Launcher","W","H",5,75.0,{"bmats":125,"rmats":15},750],
 ["cityCascadier873","Cascadier 873","W","S",40,30.0,{"bmats":60},300],
 ["cityCataraMoII","Catara mo.II","C","S",20,80.0,{"rmats":15},800],
 ["cityCatenaRtIVAutoRifle","Catena rt.IV Auto-Rifle","C","S",15,90.0,{"bmats":120},900],
 ["cityClancyCinderM3","Clancy Cinder M3","W","S",15,90.0,{"bmats":130},900],
 ["cityCometaT29","Cometa T2-9","B","S",30,50.0,{"bmats":60},500],
 ["cityCremariMortar","Cremari Mortar","B","H",5,50.0,{"bmats":100,"rmats":25},500],
 ["cityCutlerFoebreaker","Cutler Foebreaker","W","H",5,250.0,{"bmats":100,"rmats":5},2500],
 ["cityCutlerLauncher4","Cutler Launcher 4","W","H",5,50.0,{"bmats":100,"rmats":35},500],
 ["cityDaucusIsgIII","Daucus isg.III","C","H",5,125.0,{"bmats":100,"rmats":5},1250],
 ["cityE681BHullbreakerMine","E681-B Hullbreaker Mine","B","A",5,125.0,{"bmats":125,"emats":35},1250],
 ["cityEleosInfantryDagger","Eleos Infantry Dagger","C","U",10,100.0,{"bmats":200},0],
 ["logEngineerColonial","Fabri Rucksack","C","C",15,90.0,{"bmats":100},900],
 ["cityFaliasRaidingClub","Falias Raiding Club","W","U",10,100.0,{"bmats":200},0],
 ["cityFiddlerSubmachineGunModel868","Fiddler Submachine Gun Model 868","W","S",20,80.0,{"bmats":120},800],
 ["cityFirstAidKit","First Aid Kit","B","M",10,35.0,{"bmats":60},0],
 ["cityFlareMortarShell","Flare Mortar Shell","B","H",15,100.0,{"bmats":60,"emats":15},1000],
 ["cityFlightMask","Flight Mask","B","U",5,75.0,{"bmats":150},0],
 ["cityFuscinaPiI","Fuscina pi.I","C","S",20,80.0,{"bmats":140},800],
 ["logGasMask","Gas Mask","B","U",20,100.0,{"bmats":160},0],
 ["logGasFilter","Gas Mask Filter","B","U",20,50.0,{"bmats":100},0,"Gas Mask"],
 ["cityGentlemanSPeacoat","Gentleman's Peacoat","W","C",15,90.0,{"bmats":100},900],
 ["cityGreenAshGrenade","Green Ash Grenade","B","S",5,100.0,{"bmats":140},1000],
 ["cityGrenadierSBaldric","Grenadier's Baldric","C","C",15,90.0,{"bmats":100},900],
 ["cityGunnerSBreastplate","Gunner's Breastplate","W","C",5,90.0,{"bmats":150},900],
 ["cityHavocCharge","Havoc Charge","B","U",5,60.0,{"bmats":75,"hemats":40},0],
 ["cityHavocChargeDetonator","Havoc Charge Detonator","B","U",5,60.0,{"bmats":75,"hemats":20},0,"Havoc Charge"],
 ["cityHeavyTopcoat","Heavy Topcoat","C","C",15,90.0,{"bmats":100},900],
 ["cityHydraSWhisper","Hydra's Whisper","C","U",5,100.0,{"bmats":100,"emats":80},0],
 ["cityIgnifist30","Ignifist 30","C","H",10,75.0,{"bmats":85,"emats":70},750],
 ["cityKLG9012LunaireF","KLG901-2 Lunaire F","C","H",5,50.0,{"bmats":100,"rmats":35},500],
 ["cityKRF1750Dragonfly","KRF1-750 Dragonfly","C","S",15,150.0,{"bmats":130},1500],
 ["cityKRN886127GastMachineGun","KRN886-127 Gast Machine Gun","C","S",5,100.0,{"rmats":25},1000],
 ["cityKRR2790Omen","KRR2-790 Omen","C","S",15,90.0,{"bmats":155},900],
 ["cityLamentumMmIV","Lamentum mm.IV","C","H",5,125.0,{"bmats":100,"rmats":5},1250],
 ["cityLegionarySOilcoat","Legionary's Oilcoat","C","C",15,90.0,{"bmats":100},900],
 ["cityListeningKit","Listening Kit","B","U",5,60.0,{"bmats":150},0],
 ["logMsupps","Maintenance Supplies","B","R",100,125.0,{"bmats":250},1250],
 ["cityMaloneMK2","Malone MK.2","W","S",5,100.0,{"rmats":25},1000],
 ["cityMaloneRatcatcherMK1","Malone Ratcatcher MK.1","W","H",5,125.0,{"bmats":100,"rmats":5},1250],
 ["cityMammon91B","Mammon 91-b","B","H",20,80.0,{"bmats":100,"emats":20},800],
 ["logMedicColonial","Medic Fatigues","C","C",15,90.0,{"bmats":100},900],
 ["cityMedicusApron","Medicus Apron","C","C",5,90.0,{"bmats":150},900],
 ["cityMetalBeam","Metal Beam","B","U",5,20.0,{"bmats":25},0],
 ["cityModel8Kappa","Model-8 “Kappa”","B","A",5,100.0,{"bmats":80,"hemats":15},1000],
 ["cityMortarShell","Mortar Shell","B","H",15,100.0,{"bmats":60,"emats":70},1000],
 ["cityMountedBonesawMK3","Mounted Bonesaw MK.3","W","H",5,250.0,{"bmats":100,"rmats":5},2500],
 ["cityMountedFissuraGdI","Mounted Fissura gd.I","C","H",5,125.0,{"bmats":100,"rmats":5},1250],
 ["cityNavalBuoy","Naval Buoy","B","A",5,125.0,{"bmats":150},1250],
 ["cityNevilleAntiTankRifle","Neville Anti-Tank Rifle","W","H",3,37.5,{"bmats":150},375],
 ["cityNo1TheLiarSubmachineGun","No.1 “The Liar” Submachine Gun","W","S",20,80.0,{"bmats":120},800],
 ["cityNo2Loughcaster","No.2 Loughcaster","W","S",20,70.0,{"bmats":100},700],
 ["cityNo2BHawthorne","No.2B Hawthorne","W","S",15,60.0,{"bmats":70},600],
 ["cityNo4ThePilloryScattergun","No.4 The Pillory Scattergun","W","S",15,100.0,{"bmats":80},1000],
 ["cityOfficerSRegalia","Officer's Regalia","W","C",3,90.0,{"bmats":100},900],
 ["cityOfficialisAttire","Officialis' Attire","C","C",3,90.0,{"bmats":100},900],
 ["cityOutriderSMantle","Outrider's Mantle","W","C",15,90.0,{"bmats":100},900],
 ["logTankWarden","Padded Boiler Suit","W","C",15,90.0,{"bmats":100},900],
 ["cityPhysicSCuirass","Physic's Cuirass","W","C",5,90.0,{"bmats":150},900],
 ["logMedicWarden","Physician's Jacket","W","C",15,90.0,{"bmats":100},900],
 ["cityPT815SmokeGrenade","PT-815 Smoke Grenade","B","S",15,75.0,{"bmats":80},750],
 ["cityQuillbackTorpedo","Quillback Torpedo","B","A",5,125.0,{"bmats":125,"emats":75},1250],
 ["logRadio","Radio","B","U",5,50.0,{"bmats":75},0],
 ["cityRadioBackpack","Radio Backpack","B","U",5,75.0,{"bmats":150},0],
 ["cityReconCamo","Recon Camo","C","C",15,90.0,{"bmats":100},900],
 ["cityRemexGarb","Remex Garb","C","C",15,90.0,{"bmats":100},900],
 ["cityRPG","RPG","B","H",15,100.0,{"bmats":60,"emats":90},1000],
 ["citySampoAutoRifle77","Sampo Auto-Rifle 77","W","S",20,70.0,{"bmats":125},700],
 ["citySandbag","Sandbag","B","U",5,15.0,{"bmats":15},0],
 ["logEngineerWarden","Sapper Gear","W","C",15,90.0,{"bmats":100},900],
 ["ammoShatter","Shatter Missile","B","A",5,250.0,{"bmats":250,"hemats":250},2500],
 ["cityShovel","Shovel","B","U",10,100.0,{"bmats":200},0],
 ["cityShrapnelMortarShell","Shrapnel Mortar Shell","B","H",15,100.0,{"bmats":60,"emats":20},1000],
 ["citySledgeHammer","Sledge Hammer","B","U",10,100.0,{"bmats":200},0],
 ["citySoldierSupplies","Soldier Supplies","B","M",10,80.0,{"bmats":80},0],
 ["citySpecialistSOvercoat","Specialist's Overcoat","W","C",15,90.0,{"bmats":100},900],
 ["logTankColonial","Tankman's Coveralls","C","C",15,90.0,{"bmats":100},900],
 ["cityTheHangman757","The Hangman 757","W","S",20,80.0,{"bmats":125},800],
 ["cityTheOspreay","The Ospreay","W","U",20,100.0,{"bmats":85,"rmats":10},0],
 ["cityTraumaKit","Trauma Kit","B","M",10,50.0,{"bmats":80},0],
 ["cityTremolaGrenadeGPb1","Tremola Grenade GPb-1","B","H",20,80.0,{"bmats":75,"emats":100},800],
 ["cityTripod","Tripod","B","U",5,60.0,{"bmats":100},0],
 ["cityVelianFlakVest","Velian Flak Vest","C","C",10,90.0,{"bmats":200},900],
 ["cityVenomCII35","Venom c.II 35","C","H",5,50.0,{"bmats":100,"rmats":15},500],
 ["cityVoltaRIRepeater","Volta r.I Repeater","C","S",15,90.0,{"bmats":100},900],
 ["cityWaterBucket","Water Bucket","B","U",50,40.0,{"bmats":80},0],
 ["cityWillowSBaneAmmo","Willow's Bane Ammo","W","U",10,100.0,{"bmats":135,"hemats":20},0],
 ["cityWillowSBaneModel845","Willow's Bane Model 845","W","H",10,50.0,{"bmats":165,"rmats":30},500],
 ["cityWindSock","Wind Sock","B","U",5,60.0,{"bmats":150},0],
 ["logWrench","Wrench","B","U",5,50.0,{"bmats":75},0],
];

function cityProduct([id,name,faction,category,size,seconds,inputs,mpfSeconds,page=name]) {
 const source='https://foxhole.wiki.gg/wiki/'+encodeURIComponent(page.replaceAll(' ','_'));
 const queue=categoryName[category];
 const site='Factory · '+queue;
 const minutes=seconds/60;
 const factory={id:'city-factory',name:'Fábrica de ciudad',site,inputs,output:size,minutes,source};
 const unit=category==='C'?'uniformes':'ud.';
 const routes=[factory];
 if(mpfSeconds)routes.push(mpfRoute(factory,{site:'Mass Production Factory · '+queue,minutes:mpfSeconds/60}));
 const calcGroup=category==='C'?'uniforms':category==='A'?'ammunition':'logistics';
 return [id,{name,faction:factionName[faction],unit,calcGroup,factoryCategory:queue,
   site,minutes,inputs,source,routes,packs:[{name:'Caja',size}]}];
}
const all=rows.map(cityProduct);
export const cityProducts=Object.fromEntries(all.filter(([id])=>id.startsWith('city')));
export const cityExisting=Object.fromEntries(all.filter(([id])=>!id.startsWith('city')));

// Preserve original useful product labels, packs, alternate facility routes and saved route IDs.
export function mergeCityProducts(existing) {
 const result={...cityProducts,...existing};
 for(const [id,city] of Object.entries(cityExisting)) {
  const current=result[id];
  if(!current){result[id]=city;continue;}
  let hadFactory=false;
  const routes=(current.routes||[]).map(route=>{
   if(!route.site?.startsWith('Factory · '))return route;
   hadFactory=true;
   return {...route,...city.routes[0],id:route.id,name:route.name};
  });
  if(!hadFactory)routes.unshift(city.routes[0]);
  const mpf=city.routes[1];
  if(mpf&&!routes.some(r=>r.mpf))routes.push(mpf);
  const first=routes[0];
  result[id]={...current,factoryCategory:city.factoryCategory,routes,site:first.site,minutes:first.minutes,inputs:first.inputs};
 }
 return result;
}
