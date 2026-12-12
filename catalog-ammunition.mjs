// Foxhole Wiki production tables; values are per batch in loose units.
import {mpfRoute} from './mpf.mjs';

const wiki = slug => 'https://foxhole.wiki.gg/wiki/' + slug;
const mpfSource = wiki('Mass_Production_Factory');
const route = (id,name,site,inputs,output,seconds,mw) => ({
  id,name,site,inputs,output,minutes:seconds/60,...(mw === undefined ? {} : {mw})
});
const town = (section,inputs,output,seconds) => route('town','Fábrica de ciudad','Factory · '+section,inputs,output,seconds);
const siteRoute = (id,building,upgrade,mw,inputs,output,seconds) =>
  route(id,'Facility · '+(upgrade || building),building+(upgrade ? ' · '+upgrade : ''),inputs,output,seconds,mw);
const shells = (inputs,seconds) => siteRoute('large-shell','Ammunition Factory','Large Shell Factory',4,inputs,1,seconds);
const foundry = (inputs,seconds) => siteRoute('heavy-foundry','Infantry Kit Factory','Heavy Munitions Foundry',24,inputs,200,seconds);
const ammoFacility = (inputs,seconds) => siteRoute('ammo-factory','Ammunition Factory',null,4,inputs,1,seconds);
const rockets = (inputs,seconds) => siteRoute('rocket-battery','Ammunition Factory','Rocket Battery Workshop',4,inputs,1,seconds);
const heavy = (...args) => town('Heavy Ammunition',...args);
const product = (name,faction,unit,calcGroup,slug,options,packs=[]) => {
  const source = wiki(slug);
  const routes = options.map(option => ({...option,source:option.source || source}));
  const {site,minutes,inputs,mw} = routes[0];
  return {name,faction,unit,calcGroup,site,minutes,inputs,source,routes,packs,...(mw === undefined ? {} : {mw})};
};
const withAmmoMpf = (options,seconds) => {
  const city = options[0];
  return [...options,mpfRoute(city,{
    max:9,minutes:seconds/60,site:city.site.replace(/^Factory/,'Mass Production Factory'),source:mpfSource
  })];
};
const ammo = (name,slug,options,crate,pallet,unit='proyectiles',mpfSeconds) =>
  product(name,'common',unit,'ammunition',slug,
    mpfSeconds === undefined ? options : withAmmoMpf(options,mpfSeconds),
    [{name:'Caja',size:crate},...(pallet ? [{name:'Palé',size:pallet}] : [])]);
const gun = (name,ammo,faction,slug,rmats,seconds,mpfSeconds,garage=false) => {
  const city = route(garage?'garage':'construction-yard',garage?'Garaje':'Patio de construcción',
    garage?'Garaje':'Construction Yard',{rmats},1,seconds);
  const mpfSite = 'Mass Production Factory · '+(garage?'Vehicles':'Structures');
  const baseCrate = route('mpf-base','Producción en masa (MPF)',mpfSite,{rmats:rmats*3},3,mpfSeconds);
  const mpf = mpfRoute(baseCrate,{max:5,minutes:mpfSeconds/60,site:mpfSite,source:mpfSource});
  return {...product(name,faction,'ud.','artillery',slug,[city,mpf],[{name:'Caja de MPF',size:3}]),ammo};
};

export const ammunitionProducts = {
  ammo120: ammo('120 mm','120mm',[heavy({bmats:120,hemats:10},5,55),shells({cmats:2,hemats:2},25)],5,120,undefined,550),
  ammo150: ammo('150 mm','150mm',[heavy({bmats:120,hemats:60},5,65),shells({cmats:3,hemats:12},40)],5,120,undefined,650),
  ammo40: ammo('40 mm','40mm',[heavy({bmats:160,emats:240},20,200),foundry({cmats:175,emats:1320},18000)],20,null,undefined,2000),
  ammo68: ammo('68 mm','68mm',[heavy({bmats:120,emats:240},20,200),foundry({cmats:130,emats:1320},18000)],20,null,undefined,2000),
  ammo75: ammo('75 mm','75mm',[shells({cmats:2,hemats:8},60)],1,60),
  ammo945: ammo('94,5 mm','94.5mm',[shells({cmats:2,hemats:8},60)],1,60),
  ammo30: ammo('30 mm','30mm',[town('Heavy Arms',{bmats:80,emats:40},20,100),foundry({cmats:45,emats:220},9000)],20,null,undefined,1000),
  ammo20: ammo('20 mm','20mm',[heavy({bmats:120},5,55),ammoFacility({cmats:4},10)],5,120,'cargadores',550),
  ammo127: ammo('12,7 mm','12.7mm',[town('Small Arms',{bmats:100},20,70)],20,null,'cargadores',700),
  ammo250Purity: ammo('250 mm · Purity','Purity',[heavy({bmats:120,hemats:100},5,150),ammoFacility({cmats:5,hemats:24},30)],5,60,undefined,1500),
  ammo950: ammo('950-70b · Proyectil antiaéreo','950-70b_Anti-Aircraft_Shell',[
    heavy({bmats:100,hemats:15},5,65),
    siteRoute('large-shell','Ammunition Factory','Large Shell Factory',undefined,{cmats:2,hemats:3},1,25)
  ],5,60,undefined,650),
  ammoRocket3C: ammo('Cohete explosivo 3C','3C-High_Explosive_Rocket',[rockets({cmats:2,hemats:4},25)],1,60,'cohetes'),
  ammoRocket4C: ammo('Cohete incendiario 4C','4C-Fire_Rocket',[rockets({cmats:2,hemats:4},25)],1,60,'cohetes'),
  // Use the current 1.68 building table: the older Ogre item page is still a stub.
  ammoOgre: ammo('921 Ogre Rocket','Ammunition_Factory',[rockets({cmats:10,hemats:25},25)],1,120,'cohetes'),
  ammoShatter: ammo('Shatter Missile','Shatter_Missile',[
    heavy({bmats:250,hemats:250},5,250),rockets({cmats:15,hemats:28},25)
  ],5,60,'cohetes',2500),
  koronides: gun('120-68 Koronides','120 mm','colonial','Koronides',50,28,2500,true),
  thunderbolt: gun('50-500 Thunderbolt','150 mm','colonial','50-500',195,215,9750),
  huberLariat: gun('Huber Lariat','120 mm','warden','Huber_Lariat_120mm',35,39,1750),
  huberExalt: gun('Huber Exalt','150 mm','warden','Huber_Exalt_150mm',175,193,8750)
};
