import {ui} from './i18n.mjs?v=0.1.83';
import {products} from './catalog.mjs'
import {fabricationGroups} from './catalog-groups.mjs'
import {wikiEntityIndex,wikiEntityMetadata} from './wiki-entity-labels.mjs'
import {catalogPickerLabel} from './picker-presentation.mjs?v=0.1.78'
import {depotIconFor,specificItemIcon} from './depot-icons.mjs?v=0.3.0'

const compare = new Intl.Collator('es',{numeric:true,sensitivity:'base'})
const factionLabels = {colonial:'Colonial',warden:'Warden',common:'Común'}
const typeAliases = [
  [/aircraft|dive bomber/i,'avión aeronave'],
  [/torpedo bomber/i,'torpedero bombardero torpedos'],
  [/dive bomber/i,'bombardero picado'],
  [/tank(?!er)|tankette/i,'tanque carro combate'],
  [/truck/i,'camión'],
  [/submarine/i,'submarino sub'],
  [/destroyer(?! tank)/i,'destructor'],
  [/frigate/i,'fragata'],
  [/carrier/i,'portaaviones'],
  [/battleship/i,'acorazado'],
  [/ship|boat|freighter|barge|submarine|destroyer(?! tank)|frigate|battleship|carrier/i,'barco buque'],
  [/locomotive|train|(?:flatbed|caboose|container|box|artillery) car/i,'tren'],
  [/\bcar$|caboose/i,'vagón'],
  [/locomotive/i,'locomotora'],
  [/artillery|field gun|mortar|field cannon/i,'artillería cañón'],
]
const clean = value => String(value??'').normalize('NFD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'')
const diaryOrder = [
  ['dry-dock','Dry Dock · Barcos grandes'],
  ['large-tanks','Heavy Tank Assembly · Tanques'],
  ['large-aircraft','Aircraft Assembly · Aviones'],
  ['train-upgrade','Train Assembly · Trenes avanzados'],
  ['large-trains','Large Assembly Station · Trenes de base'],
  ['large-rockets','Large Assembly Station · Artillería de cohetes'],
  ['large-other','Large Assembly Station · Otros'],
  ['small-tank-factory','Tank Factory'],
  ['small-battery-line','Battery Line'],
  ['small-field-station','Field Station'],
  ['small-weapons-platform','Weapons Platform'],
  ['small-motor-pool','Motor Pool'],
  ['small-base','Small Assembly Station · Base'],
  ['tiny-aircraft','Aviones de reconocimiento'],
  ['shipyard','Embarcaciones pequeñas'],
  ['artillery','Artillería y armas de campo'],
  ['garage-tanks','Garaje · Tanques y blindados'],
  ['garage','Garaje y logística'],
  ['other','Otros vehículos'],
]
const labels = new Map(diaryOrder)
// Pin finished structures in the game catalog, not their transportable construction parts.
const structureGroups = [
  ['Estructuras grandes de búnker', [
    ['LRArtillery','Storm Cannon','Cañón de tormenta SC 300 mm'],
    ['FortLargeRadar','SC-3 Aerial Interceptor Array','Radar aéreo SC3 interceptor aeronaves'],
    ['IntelCenter','Intelligence Center','Centro de inteligencia intel radar IC'],
    ['WeatherStation','Weather Station','Estación meteorológica radar del tiempo WS'],
    ['FortGarrisonStation','Underground Fortress','Fortaleza subterránea'],
  ]],
  ['Objetivos estratégicos', [['FacilityVehicleFactory3','Dry Dock','Dique seco astillero naval drydock']]],
]
function diaryStructures() {
  return structureGroups.map(([label,rows])=>({section:ui('Estructuras'),label:ui(label),entries:rows.flatMap(([id,title,role])=>{
    const key='structure:'+id
    const e=wikiEntityIndex[key]
    return e?.kind==='structure'?[{key,name:e.name,title,role,icon:specificItemIcon(key)||'bunker'}]:[]
  })})).filter(g=>g.entries.length)
}

function diaryGroup(entity, assembly, artillery) {
  const type = entity.type??''
  if (/^(?:Amphibious )?Scout Aircraft$/.test(type)) return 'tiny-aircraft'
  if (assembly==='large-other' && /Locomotive|Car$|Caboose/.test(type)) return 'large-trains'
  if (assembly && assembly!=='other' && labels.has(assembly)) return assembly
  if (artillery||/^(?:Field |Large Field |Heavy Field )/.test(type)) return 'artillery'
  if (/^(?:Light Boat|Motorboat|Landing Ship|Light Freighter|Mine Boat|Gunboat|Freighter|Barge|Gunship)$/.test(type)) return 'shipyard'
  if (assembly==='other' && /Tank(?!er)|Tankette|Armoured Car|Half-Track$/.test(type)) return 'garage-tanks'
  return assembly==='other' ? 'garage' : 'other'
}
export function diaryVehicleGroups(activeFaction, mode='built') {
  const own = activeFaction==='warden'?'warden':'colonial'
  const rival = own==='colonial'?'warden':'colonial'
  const losses = mode==='destroyed'||mode==='partisan-destroyed'
  const theft = mode==='stolen'
  const order = losses||theft?[rival,'common',own]:[own,'common',rival]
  const productByEntity = new Map()
  for (const [id,p] of Object.entries(products)) {
    const meta = wikiEntityMetadata(id,p)
    if (meta && (meta.kind==='vehicle'||p.calcGroup==='artillery') && !productByEntity.has(meta.id)) {
      productByEntity.set(meta.id,{shown:catalogPickerLabel(id,p),artillery:p.calcGroup==='artillery'})
    }
  }
  const assemblyByEntity = new Map()
  for (const faction of ['colonial','warden']) for (const group of fabricationGroups(faction)) {
    for (const [id,p] of group.entries) {
      const entity = wikiEntityMetadata(id,p)
      if (entity && (!assemblyByEntity.has(entity.id)||assemblyByEntity.get(entity.id)==='other')) assemblyByEntity.set(entity.id,group.id)
    }
  }
  const buckets = new Map(diaryOrder.map(([id])=>[id,[]])), seen = new Set()
  for (const e of Object.values(wikiEntityIndex)) {
    const product = productByEntity.get(e.id), shown=product?.shown
    if ((e.kind!=='vehicle'&&!shown)||!Object.hasOwn(factionLabels,e.faction)) continue
    const unique = `${e.faction}:${clean(e.name)}`
    if (seen.has(unique)) continue
    seen.add(unique)
    const aliases = typeAliases.filter(([pattern])=>pattern.test(e.type??'')).map(([,label])=>label)
    const group = diaryGroup(e,assemblyByEntity.get(e.id),product?.artillery)
    // Hide only the player's own faction-locked models in the loss entry picker.
    // Large Ships / Aircraft capture rules: foxhole.wiki.gg/wiki/Large_Ships and /wiki/Aircraft.
    const factionLocked = group==='dry-dock'||group==='large-aircraft'
    if ((losses&&e.faction===own&&factionLocked) || (theft&&(factionLocked||e.kind!=='vehicle'))) continue
    const station = group.startsWith('large-')||group==='train-upgrade'?'Large Assembly Station':
      group.startsWith('small-')?'Small Assembly Station':group==='shipyard'?'Shipyard astillero':''
    buckets.get(group).push({
      key:e.id, name:e.name, faction:e.faction, title:shown?.title||e.displayName||e.name, ammo:shown?.ammo||e.ammo||'',
      role:[e.name,e.type,e.shipRole,factionLabels[e.faction],station,...(e.aliases??[]),...aliases].filter(Boolean).join(' '),
      icon:depotIconFor(e.name,'unidad','Vehicles'),
    })
  }
  const groups = order.flatMap(faction=>diaryOrder.flatMap(([id,label])=>{
    const entries = buckets.get(id).filter(e=>e.faction===faction).sort((a,b)=>compare.compare(a.title,b.title))
    const section = ui(factionLabels[faction])+(losses&&faction===own?ui(' · Capturables'):'')
    return entries.length?[{label:ui(label),section,entries}]:[]
  }))
  return theft?groups:[...groups,...diaryStructures()]
}

export function diaryEntryName({manual,customName,vehicleKey,groups}) {
  if (!manual) return groups.flatMap(g=>g.entries).find(e=>e.key===vehicleKey)?.name??''
  const name=String(customName??'').trim()
  return name.length<=80?name:''
}
