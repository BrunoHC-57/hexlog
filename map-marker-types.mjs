import {ui,formatUI} from './i18n.mjs?v=0.1.83';
const definitions = [
 [8,'Base avanzada · Rally','building','rally-base'],
 [11,'Hospital','building','hospital',true],
 [12,'Garaje','building','camion'],
 [17,'Refinería','building','refinery'],
 [18,'Astillero','building','barco-pequeno'],
 [19,'Centro de ingeniería','building','logistica'],
 [20,'Campo de chatarra','resource','chatarra'],
 [21,'Campo de componentes','resource','componentes'],
 [23,'Campo de azufre','resource','azufre'],
 [28,'Torre de observación','building','structure-intelligence-center',true],
 [32,'Mina de azufre','resource','extractor-sulfur'],
 [33,'Storage Depot','building','storage-depot'],
 [34,'Fábrica','building','factory'],
 [35,'Estación de guarnición','building','bunker',true],
 [38,'Mina de chatarra','resource','extractor-salvage'],
 [39,'Patio de construcción','building','logistica',true],
 [40,'Mina de componentes','resource','extractor-components'],
 [45,'Base reliquia','building','relic-base'],
 [51,'Fábrica de producción en masa','building','factory'],
 [52,'Seaport','building','seaport'],
 [53,'Coastal Gun','building','coastal-gun',false,'coastal'],
 [56,'Town Hall · T1','building','town-hall'],
 [57,'Town Hall · T2','building','town-hall'],
 [58,'Town Hall · T3','building','town-hall'],
 [59,'Storm Cannon','building','structure-storm-cannon',false,'storm'],
 [60,'Intelligence Center','building','structure-intelligence-center',false,'intel'],
 [61,'Campo de carbón','resource','carbon'],
 [62,'Campo de petróleo','resource','petrol'],
 [75,'Plataforma marina','resource','petrol'],
 [83,'Weather Station','building','structure-weather-station',false,'weather'],
 [84,'Puesto de mortero','building','bunker',true],
 [88,'Aircraft Depot','building','aircraft-depot'],
 [89,'Fábrica de aeronaves','building','aircraft-factory'],
 [91,'Pista de aterrizaje (T1)','building','runway'],
 [92,'Pista de aterrizaje (T2)','building','runway'],
]
export const mapMarkerTypes=Object.freeze(Object.fromEntries(definitions.map(([id,name,group,icon,secondary=false,rangeKey])=>
 [id,Object.freeze({name,group,icon,secondary,...(id===91||id===92?{runway:true}:{}),...(rangeKey?{rangeKey}:{})})])))
const note='Perfil de Foxhole; no indica si la estructura está activa.'
export const mapRanges=Object.freeze({
 coastal:{name:'Coastal Gun',icon:'coastal-gun',max:200,min:150,kind:'coastal',label:'Radio automático aprox. 200 m · más preciso hasta 150 m',note:'Desde el centro del icono. En el juego se mide desde el borde; la represalia puede llegar más lejos.',source:'https://foxhole.wiki.gg/wiki/Coastal_Gun'},
 storm:{name:'Storm Cannon',icon:'structure-storm-cannon',max:1000,min:400,kind:'artillery',label:'Alcance nominal 400–1.000 m',note:'El viento puede modificar el alcance. '+note,source:'https://foxhole.wiki.gg/wiki/Storm_Cannon'},
 intel:{name:'Intelligence Center',icon:'structure-intelligence-center',max:2500,kind:'targeted',label:'Alcance de selección de objetivo: hasta 2.500 m',note:'No representa cobertura pasiva alrededor del búnker.',source:'https://www.foxholegame.com/post/update-61-release-notes'},
 weather:{name:'Weather Station',icon:'structure-weather-station',max:4000,kind:'targeted',label:'Alcance de selección de objetivo: hasta 4.000 m',note:'No representa cobertura meteorológica continua.',source:'https://www.foxholegame.com/post/update-66-release-notes'},
 sc3:{name:'SC-3 Aerial Interceptor Array',icon:'structure-sc-three',max:6000,min:500,kind:'targeted',label:'Alcance de selección de objetivo: 500–6.000 m',note:'El área de inteligencia se calcula alrededor del objetivo, no del búnker.',source:'https://www.foxholegame.com/post/update-65-release-notes'},
})
export const pinTypes=Object.freeze({
 own:{name:'Mi base',symbol:'⌂'},
 enemy:{name:'Base enemiga',symbol:'⚑'},
 scout:{name:'Punto de observación',symbol:'◉'},
 partisan:{name:'Objetivo partisano',symbol:'✕'},
 logistics:{name:'Punto logístico',symbol:'▣'},
})
export const legacyPinType=Object.freeze({name:'Sin tipo (anteriores)',symbol:'●'})
export function pinTypeKey(pin){return Object.hasOwn(pinTypes,pin?.type)?pin.type:'legacy'}
export function pinRange(pin){
 if(Object.hasOwn(mapRanges,pin?.structure))return mapRanges[pin.structure]
 const max=pin?.radius
 return Number.isInteger(max)&&max>=1&&max<=10000?{max,kind:'manual',label:ui('Radio anotado: {n} m',{n:formatUI(max)}),note:'Distancia introducida a mano; no es un dato de la War API.'}:null
}
export const regionMetres=Object.freeze({width:2184,height:1890})
export function ringSize(radius,extent=regionMetres){
 return {width:200*radius/extent.width,height:200*radius/extent.height}
}
export function overviewProjection(point,regionCenter){ // Each original regional raster is 1024 × 888 pixels.
 const w=1024/10264,h=888/6216
 return {point:{x:regionCenter.x+(point.x-.5)*w,y:regionCenter.y+(point.y-.5)*h},
   extent:{width:regionMetres.width/w,height:regionMetres.height/h}}
}
