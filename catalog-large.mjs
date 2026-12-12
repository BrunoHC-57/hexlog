// Foxhole vehicle recipes and logistics only. No construction/setup costs included.
const wiki = slug => 'https://foxhole.wiki.gg/wiki/' + slug;
const product = (name, faction, inputs, site, minutes, tech, source, projectGroup, mw) => ({
  name, faction, inputs, site, minutes, tech, source: wiki(source), projectGroup, mw
});
const shippable = name => ({name,group:'Piezas navales',unit:'ud.',capacity:1,carrier:'Carga individual'});
const aircraftPart = name => ({name,group:'Piezas de avión',unit:'ud.'});
export const largeMaterials = {
  navalHull:shippable('Segmento de casco naval'),
  navalPlating:shippable('Blindaje naval'),
  navalTurbine:shippable('Componente de turbina naval'),
  largeEngineWarden:aircraftPart('Motor grande Warden'),
  largePartsWarden:aircraftPart('Pieza mecánica grande Warden'),
};
const recipe = (id,name,inputs,site,minutes,mw,source) => ({
  id,name,out:1,inputs,site,minutes,mw,source:wiki(source)
});
const nav = 'Naval Works';
const hangar = 'Strategic Maintenance Hangar';
export const largeRecipes = {
  navalHull:[recipe('naval-hull','Fabricar segmento de casco',{pcons:60,a1:2,a2:2,a4:10,rareAlloys:4,shielding:4},nav,25,2,'Naval_Works')],
  navalPlating:[recipe('naval-plating','Fabricar blindaje naval',{cmats:2,shielding:1},nav,5,2,'Naval_Shell_Plating')],
  navalTurbine:[recipe('naval-turbine','Fabricar componente de turbina',{a5:20,rareAlloys:20},nav,720,2,'Naval_Works')],
  largeEngineWarden:[recipe('amf-warden-large-engine','Fabricar motor grande Warden',{scons:15,a4:25},hangar,20,10,'Strategic_Maintenance_Hangar')],
  largePartsWarden:[recipe('amf-warden-large-parts','Fabricar pieza grande Warden',{scons:5,a3:25},hangar,20,10,'Strategic_Maintenance_Hangar')],
};
const ship = (name,faction,hull,plating,hours,tech,extra={}) => product(name,faction,
  {navalHull:hull,navalPlating:plating,...extra},'Dry Dock',60*hours,tech,'Dry_Dock','dry-dock',10);
const tank = (name,faction,scons,a3,a4,a5,hours,tech,source,extra={}) => product(name,faction,
  {scons,a3,a4,a5,...extra},'Heavy Tank Assembly',60*hours,tech,source,'large-tanks',8);
const train = (name,faction,inputs,minutes,tech,source,isBase=false) => product(name,faction,
  inputs,isBase?'Large Assembly Station':'Train Assembly',minutes,tech,source,'large-trains',8);
const plane = (name,faction,inputs,minutes,tech,source) => product(name,faction,
  inputs,'Aircraft Assembly',minutes,tech,source,'large-aircraft',8);
const bomber = {scons:60,a3:25,a4:40,a5:65,rareAlloys:12,shielding:10};
export const largeProducts = {
  blacksteele:ship('Blacksteele','warden',12,12,6,'Blacksteele'),
  callahan:ship('Callahan','warden',20,20,10,'Callahan',{navalTurbine:4}),
  mercy:ship('Mercy','warden',16,20,10,'Mercy'),
  nakki:ship('Nakki','warden',15,15,6,'Nakki'),
  trident:ship('AC-b Trident','colonial',15,15,6,'Trident'),
  conqueror:ship('Conqueror','colonial',12,12,6,'Conqueror'),
  poseidon:ship('Poseidon','colonial',16,20,10,'Poseidon'),
  titan:ship('Titan','colonial',20,20,10,'Titan',{navalTurbine:4}),
  bluefin:ship('BMS Bluefin','common',25,25,8,'Bluefin'),
  bowhead:ship('BMS Bowhead','common',8,15,4,'Bowhead'),
  longhook:ship('BMS Longhook','common',8,15,4,'Longhook'),
  tummler:ship('Tümmler by VAC','common',8,15,4,'Tümmler'),

  hasta:tank('Lance-25 Hasta','colonial',60,65,45,65,24,'Hasta','Assembly_Materials_V'),
  sarissa:tank('Lance-46 Sarissa','colonial',150,65,40,85,24,'Sarissa','Assembly_Materials_V'),
  lampades:tank('Lance-50 Lampades','colonial',75,80,65,70,18,'Lampades','Assembly_Materials_V'),
  ares:tank('O-75b Ares','colonial',275,105,95,105,48,'Ares','O-75b_%E2%80%9CAres%E2%80%9D',{rareAlloys:3}),
  juggernaut:tank('Flood Juggernaut Mk. VII','warden',40,65,30,45,22,'Juggernaut','Assembly_Materials_V'),
  stain:tank('Flood Mk. IX Stain','warden',150,65,40,85,24,'Stain','Assembly_Materials_V'),
  veilcleave:tank('Flood Veilcleave Mk. X','warden',75,80,65,70,18,'Veilcleave','Assembly_Materials_V'),
  predator:tank('Cullen Predator Mk. III','warden',275,105,95,105,48,'Predator','Assembly_Materials_V',{rareAlloys:3}),

  holdout:train('BMS Holdout','common',{pcons:20,a2:15,a3:5},30,'Black Bolt','LAS',true),
  roadhouse:train('BMS Roadhouse','common',{pcons:20,a2:15,a3:5},30,'Black Bolt','LAS',true),
  bloodtender:train('BMS Bloodtender','common',{scons:60,a3:45,a4:55,a5:40,rareAlloys:2},2160,'Bloodtender','BMS_Bloodtender'),
  tempest:train('Tempest Cannon RA-2','common',{scons:285,a3:95,a4:105,a5:105,rareAlloys:35,shielding:45},4320,'Tempest Cannon','Tempest_Cannon_RA-2'),
  steelbreaker:train('Aegis Steelbreaker K5a','colonial',{scons:30,a1:30,a4:30},30,'Steelbreaker','Steelbreaker'),
  warsmith:train('O’Brien Warsmith v.215','warden',{scons:30,a1:30,a4:30},30,'Warsmith','Warsmith'),

  harpy:plane('Daimon aK-5 Harpy','colonial',{pcons:40,a2:200,a3:50,rareAlloys:2,smallEngineColonial:2,smallPartsColonial:7},60,'Harpy','Heavy_Fighter_Aircraft'),
  tzykalia:plane('V-1 Tzykalia','colonial',{...bomber,largeEngineColonial:2,largePartsColonial:9},240,'Tzykalia','Tzykalia'),
  whiteRaven:plane('Tulka I1.9 White Raven','warden',{pcons:40,a2:200,a3:50,rareAlloys:2,smallEngineWarden:1,smallPartsWarden:5},60,'White Raven','White_Raven'),
  wyvern:plane('Tulka S2 Wyvern','warden',{pcons:25,a1:85,a2:135,a3:30,rareAlloys:4,smallEngineWarden:2,smallPartsWarden:5},60,'Wyvern','Wyvern'),
  zealot:plane('Rinnspeir Mk. I Zealot','warden',{scons:5,a3:20,a4:20,rareAlloys:6,shielding:10,largeEngineWarden:2,largePartsWarden:5},120,'Zealot','Zealot'),
  welkinrive:plane('Tulka P4 Welkinrive','warden',{...bomber,largeEngineWarden:2,largePartsWarden:9},240,'Welkinrive','Welkinrive'),
};
