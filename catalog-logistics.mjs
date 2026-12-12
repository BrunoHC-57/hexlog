// Foxhole 1.68. All route quantities are raw numbers per actual order/batch;
// e.g. a 10-crate uniform order outputs 150 uniforms, not 10 units.
const wiki = slug => 'https://foxhole.wiki.gg/wiki/' + slug
const route = (id,name,site,inputs,output,minutes,slug,mw) =>
  ({id,name,site,inputs,output,minutes,source:wiki(slug),...(mw===undefined?{}:{mw})})
const product = (name,faction,unit,calcGroup,slug,routes,packSize) => ({
  name,faction,unit,calcGroup,source:wiki(slug),routes,
  site:routes[0].site,inputs:routes[0].inputs,minutes:routes[0].minutes,
  ...(packSize ? {packs:[{name:'Caja',size:packSize}]} : {})
})

const factory = (slug,group,bmats,output,minutes) =>
  route('city-factory','Fábrica de ciudad','Factory · '+group,{bmats},output,minutes,slug)
const mpf = (slug,group,packSize,batches,timePerCrate) =>
  batches.map((bmats,index)=>{
    const crates = index + 3
    return route('city-mpf-'+crates,'MPF · '+crates+' cajas','Mass Production Factory · '+group,
      {bmats},packSize*crates,timePerCrate*crates,slug)
  })
const uniform = (name,faction,slug) => product(name,faction,'uniformes','uniforms',slug,[
  factory(slug,'Uniforms',100,15,90/60),
  route('fac-infantry-kit','Facility · 10 cajas','Infantry Kit Factory',{cmats:110},150,135,slug,12),
  ...mpf(slug,'Uniforms',15,[240,300,350,400,450,500,550],15),
],15)
const refined = (name,slug,inputs,seconds,size) => product(
  name,'common','ud.','logistics',slug,[
    route('city-refinery','Refinería de ciudad','Refinería de ciudad',inputs,1,seconds/60,slug)
  ],size
)
const utility = (name,unit,slug,bmats,size,seconds) => product(
  name,'common',unit,'logistics',slug,[factory(slug,'Utility',bmats,size,seconds/60)],size
)

export const logisticsProducts = {
  logTankColonial:uniform('Tankman’s Coveralls · tripulación','colonial','Tankman%27s_Coveralls'),
  logTankWarden:uniform('Padded Boiler Suit · tripulación','warden','Padded_Boiler_Suit'),
  logEngineerColonial:uniform('Fabri Rucksack · ingeniería','colonial','Fabri_Rucksack'),
  logEngineerWarden:uniform('Sapper Gear · ingeniería','warden','Sapper_Gear'),
  logMedicColonial:uniform('Medic Fatigues · sanidad','colonial','Medic_Fatigues'),
  logMedicWarden:uniform('Physician’s Jacket · sanidad','warden','Physician%27s_Jacket'),

  logGasMask:utility('Máscara de gas','máscaras','Gas_Mask',160,20,100),
  logGasFilter:utility('Filtro de máscara de gas','filtros','Gas_Mask',100,20,50),
  logWrench:utility('Llave inglesa','llaves','Wrench',75,5,50),
  logRadio:utility('Radio','radios','Radio',75,5,50),
  logBinoculars:utility('Prismáticos','ud.','Binoculars',75,5,50),
  logBmats:refined('Bmats · materiales básicos','Basic_Materials',{salvage:2},0.48,100),
  logRmats:refined('Rmats · materiales refinados','Refined_Materials',{components:20},40,20),
  logEmats:refined('Emats · pólvora explosiva','Explosive_Powder',{salvage:5},9.375,40),
  logHemats:refined('HEmats · pólvora pesada','Heavy_Explosive_Powder',{sulfur:5},15,30),
  logMsupps:product('Msupps · suministros de mantenimiento','common','ud.','logistics','Maintenance_Supplies',[
    factory('Maintenance_Supplies','Supplies',250,100,125/60),
    route('fac-materials','Facility · Materials Factory','Materials Factory',
      {salvage:150},20,40/60,'Maintenance_Supplies',3),
    ...mpf('Maintenance_Supplies','Supplies',100,[600,750,875,1000,1125,1250,1375],1250/60),
  ],100),
}
