import {toWorld,fromWorld,mapDistance,advanceRuler,moveRulerPoint,pointInScene} from './map-tools.mjs?v=0.1.83'
import {ui,uiLanguage,formatUI} from './i18n.mjs?v=0.1.83';
/*
 * HEXLOG: private, local war diary and public Foxhole logistics markers.
 * Source: https://github.com/clapfoot/warapi — API v1, public data only.
 */
import {mapIconAttribution,mapIconPath,mapDisplayIconPath} from './map-icon-art.mjs?v=0.1.56'
import {namedTownBases,labelsThatFit} from './map-labels.mjs?v=0.1.59'
import {factionOpacityKey,factionOpacity,regionScore,warScore,publicSuperstructures} from './map-scoreboard.mjs?v=0.1.50'
import {territoryZones,territoryTeams,refreshInterval,canRefreshWorld,usableMapPayload,opacityValues} from './map-territory.mjs?v=0.1.59'
import {mapRunwayShape,runwayAxis,approachPaths} from './map-runways.mjs?v=0.1.48'
import {mapMarkerTypes,mapRanges,pinTypes,legacyPinType,pinTypeKey,pinRange,ringSize,overviewProjection} from './map-marker-types.mjs?v=0.1.83'
import {overviewShape,overviewRegions} from './map-overview.mjs?v=0.1.48'
import {mountMapViewport} from './map-viewport.mjs?v=0.1.83'
import {terrainForRegion,terrainAttribution,terrainRegions} from './map-terrain.mjs?v=0.1.48'
import {mountVehiclePicker} from './vehicle-picker.mjs?v=0.1.87'
import {diaryVehicleGroups,diaryEntryName} from './diary-picker.mjs?v=0.1.87'

import {depotIconFor,specificItemIcon,depotIconSource} from './depot-icons.mjs?v=0.3.0'
import {diaryActions,diaryWorlds,allDiaryWars,diaryWorld,parseDiaryWar,diaryQty,diaryFilterOptions,diaryHistory,diaryTotals,removeDiaryRecord} from './diary-summary.mjs?v=0.1.83'

const API = 'https://war-service-live.foxholeservices.com/api/worldconquest'
const TTL = refreshInterval
const mapWarData = new Map()
let apiGeneration = 0
let showTerritory = true
let savedFactionOpacity = factionOpacity(null)
try{savedFactionOpacity=factionOpacity(localStorage.getItem(factionOpacityKey))}catch{}
const cache = new Map()
const requests = new Map()
let selected = ''
let filter = 'all'
const hiddenMapTypes = new Set(Object.values(mapMarkerTypes).filter(m=>m.secondary).map(m=>m.name))
const hiddenPinTypes = new Set()
let showTownNames = true
let showGlobalTownNames = true
let showMapRings = true
let activeMapRange = null
let activeRunway = null
let showApproaches = true
const mapCameras = new Map()
let coordinates = null
let diaryAction = 'destroyed'
let partisanAction = 'partisan-destroyed'
const diaryScopes = Object.fromEntries(Object.keys(diaryActions).map(type=>[type,allDiaryWars]))
const diaryCopy = {
  destroyed:{opener:'Nueva baja',submit:'Guardar baja',empty:'Aún no hay bajas en esta vista.'},
  built:{opener:'Nueva construcción',submit:'Guardar construcción',empty:'Aún no hay construcciones en esta vista.'},
  'partisan-destroyed':{opener:'Nueva baja partisana',submit:'Guardar baja partisana',empty:'Aún no hay bajas partisanas en esta vista.'},
  stolen:{opener:'Nuevo robo',submit:'Guardar robo',empty:'Aún no hay robos en esta vista.'},
}
const isPartisan = type => type==='partisan-destroyed'||type==='stolen'
let lastWar = null

const diarySingular = Object.freeze({built:'construido',destroyed:'destruido','partisan-destroyed':'destruido',stolen:'robado'})
const pretty = {
  AshFieldsHex: 'Ash Fields', DeadLandsHex: 'Deadlands', StemaLandingHex: 'Stema Landing',
  AllodsBightHex: 'Allod’s Bight', CallahansPassageHex: 'Callahan’s Passage',
  CallumsCapeHex: 'Callum’s Cape', FishermansRowHex: 'Fisherman’s Row',
  KingsCageHex: 'King’s Cage', MorgensCrossingHex: 'Morgen’s Crossing',
  OlavisWakeHex: 'Olavi’s Wake', PipersEnclaveHex: 'Piper’s Enclave',
  ReaversPassHex: 'Reaver’s Pass', TyrantFoothillsHex: 'Tyrant Foothills',
}
const factionName = { COLONIAL: 'Colonial', COLONIALS: 'Colonial', WARDENS: 'Warden', WARDEN: 'Warden' }
const nice = id => Object.hasOwn(pretty, id) ? pretty[id] : id.replace(/Hex$/, '').replace(/(?<=[a-z])(?=[A-Z])/g, ' ')
const dateLabel = value => {
  const d = new Date(value)
  return isNaN(d) ? ui("Fecha desconocida") : new Intl.DateTimeFormat(uiLanguage()==='en'?'en-GB':'es-ES', {dateStyle:'short',timeStyle:'short'}).format(d)
}
function make(tag, label = '', props = {}) {
  const element = document.createElement(tag)
  Object.assign(element, props)
  element.textContent = label
  return element
}
function button(label, fn, className = '') {
  const b = make('button', label, {type:'button',className})
  b.addEventListener('click', fn)
  return b
}
function row(...nodes) {
  const div = make('div','',{className:'hx-row'})
  div.append(...nodes)
  return div
}
function panel(...nodes) {
  const div = make('section','',{className:'hx-box'})
  div.append(...nodes)
  return div
}
function control(label, input) {
  const holder = make('label',label)
  holder.append(input)
  return holder
}
function select(items, value) {
  const menu = make('select')
  for (const [k,v] of items) menu.append(make('option',v,{value:k}))
  menu.value = value
  return menu
}
function officialLink() {
  const a = make('a',ui("Fuente: War API oficial"),{href:'https://github.com/clapfoot/warapi', target:'_blank', rel:'noopener noreferrer'})
  return a
}
function mapIconCredit(){
  const {text,source,license,licenseName}=mapIconAttribution
  const credit=make('small',ui(text)+' · ')
  credit.append(make('a',ui("Fuente de los iconos"),{href:source,target:'_blank',rel:'noopener noreferrer'}),
    document.createTextNode(' · '),make('a',licenseName,{href:license,target:'_blank',rel:'noopener noreferrer'}))
  return credit
}
function uid() {
  return globalThis.crypto?.randomUUID?.() ?? Date.now() + '-' + Math.random().toString(36).slice(2)
}
function get(path, force = false) {
  const cached = cache.get(path)
  const isStatic=path.endsWith('/static')
  if (cached&&(isStatic||(!force&&Date.now()-cached.at<TTL))) return Promise.resolve(cached.val)
  if (requests.has(path)) return requests.get(path)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 9000)
  const generation=apiGeneration
  const promise = fetch(API + path, {signal:controller.signal,credentials:'omit',cache:isStatic?'default':'no-cache'})
    .then(r => {if (!r.ok) throw new Error('War API ' + r.status); return r.json()})
    .then(val => {
      if(!usableMapPayload(path,val))throw new Error('War API: respuesta incompleta')
      if(generation===apiGeneration||!path.startsWith('/maps/'))cache.set(path, {val,at:Date.now()})
      return val
    })
    .finally(() => {clearTimeout(timer);if(requests.get(path)===promise)requests.delete(path)})
  requests.set(path,promise)
  return promise
}
export function markerFactionStyle(marker){
  if(marker.team==='Warden')return 'warden'
  if(marker.team==='Colonial')return 'colonial'
  return marker.group==='building'?'unassigned':null
}
export function markerArtworkFaction(marker){
  return marker.group==='building'?markerFactionStyle(marker):null
}
export function normalizeMarkers(dynamic, landmarks = []) {
  return (Array.isArray(dynamic?.mapItems) ? dynamic.mapItems : []).flatMap(item => {
    const {x,y} = item ?? {}
    const kind = mapMarkerTypes[item?.iconType]
    if (!kind || !Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x > 1 || y > 1) return []
    let near = '', best = Infinity
    for (const point of landmarks) {
      if (typeof point?.text !== 'string') continue
      const d = (point.x-x)**2 + (point.y-y)**2
      if (d < best) {best=d;near=point.text}
    }
    return [{x,y,name:kind.name,group:kind.group,icon:kind.icon,iconType:item.iconType,...(kind.runway?{runway:true}:{}),...(kind.rangeKey?{rangeKey:kind.rangeKey}:{}),team:Object.hasOwn(factionName,item.teamId) ? factionName[item.teamId] : 'Sin facción indicada',near}]
  })
}
const diaryRemovalDate = () => new Intl.DateTimeFormat(uiLanguage()==='en'?'en-GB':'es-ES',{dateStyle:'short',timeStyle:'medium'})
function diaryRemovalLabel(e) {
  const when = new Date(e.at)
  return `${diaryQty(e)} × ${e.name} · ${diaryWorlds[diaryWorld(e)]}${ui(' · Guerra ')}${e.war} · ${isNaN(when)?ui("Fecha desconocida"):diaryRemovalDate().format(when)}`
}
function confirmDiaryRemoval(host, candidates, name, commit, notice) {
  if (!candidates.length||host.querySelector('.hx-diary-remove-dialog[open]')) return
  const dialog = make('dialog','',{className:'hx-diary-remove-dialog'})
  const heading = make('h2',ui("¿Eliminar el registro?"),{id:'hx-diary-remove-heading'})
  dialog.setAttribute('aria-labelledby',heading.id)
  const hint = make('p',candidates.length===1
    ? ui("Se eliminará este registro completo del historial y del recuento.")
    : ui('Hay varios registros de {name}. Elige cuál quieres eliminar. Los demás se conservarán.',{name}))
  const detail = make('p','',{className:'hx-diary-remove-detail'})
  const remark = make('small')
  const error = make('p','',{className:'hx-diary-remove-error',hidden:true})
  error.setAttribute('role','alert')
  let selected = candidates.length===1?candidates[0]:null
  let saving = false
  let picker
  const cancel = button(ui("Cancelar"),()=>dialog.close())
  const confirm = button(ui("Eliminar registro"),async()=>{
    if (!selected||saving) return
    const expected = {...selected}
    saving = true
    cancel.disabled = confirm.disabled = true
    if (picker) picker.disabled = true
    error.hidden = true
    const ok = await commit(next=>{next.diary=removeDiaryRecord(next.diary,expected)},{
      onError:message=>{
        if (!dialog.isConnected) {notice(message);return}
        error.textContent=message
        error.hidden=false
      },
    })
    if (ok) { if (dialog.open) dialog.close(); notice(ui("Registro eliminado.")); return }
    saving = false
    cancel.disabled = confirm.disabled = false
    if (picker) picker.disabled = false
  },'hx-diary-remove-confirm')
  function paintSelection() {
    confirm.disabled = !selected
    detail.hidden = !selected
    detail.textContent=selected?diaryRemovalLabel(selected):''
    remark.textContent=selected?.notes?ui('Nota: {notes}',{notes:selected.notes}):''
    remark.hidden=!selected?.notes
  }
  dialog.append(heading,hint)
  if (candidates.length>1) {
    picker=select([['',ui("Elige un registro")],...candidates.map((entry,index)=>[String(index),`${index+1}. ${diaryRemovalLabel(entry)}`])],'')
    dialog.append(control(ui("Registro que quieres eliminar"),picker))
    picker.addEventListener('change',()=>{
      selected=picker.value===''?null:candidates[Number(picker.value)]
      paintSelection()
    })
  }
  dialog.append(detail,remark,error,row(cancel,confirm))
  dialog.addEventListener('cancel',event=>{if(saving)event.preventDefault()})
  dialog.addEventListener('close',()=>dialog.remove(),{once:true})
  host.append(dialog)
  paintSelection()
  dialog.showModal()
  ;(picker??cancel).focus()
}
function diary(host,state,commit,notice) {
  host.classList.add('hx-diary')
  host.append(make('h1',ui("Diario de guerra")),make('p',ui("Registra lo que construiste, destruiste o robaste. El diario no se actualiza con lo que haces en el juego.")))
  const entries = Array.isArray(state.diary) ? state.diary : []
  const warId = String(state.war || '')
  const switcher = make('div','',{className:'hx-diary-switch'})
  switcher.setAttribute('role','group')
  switcher.setAttribute('aria-label',ui("Vista del diario"))
  function activate(type) {
    if (submit.disabled||diaryAction===type) return
    diaryAction=type
    if (isPartisan(type)) partisanAction=type
    compose.open=false
    title.value=''
    mountDiaryPicker()
    paint()
  }
  const tabs = [['destroyed','Destruidos'],['built','Construidos'],['partisan','Partisano']].map(([type,label])=>{
    const tab = button(ui(label),()=>activate(type==='partisan'?partisanAction:type))
    switcher.append(tab)
    return [type,tab]
  })
  const partisanControls = make('div','',{className:'hx-diary-switch hx-diary-partisan'})
  partisanControls.setAttribute('role','group')
  partisanControls.setAttribute('aria-label',ui("Acción partisana"))
  const partisanTabs = ['partisan-destroyed','stolen'].map(type=>{
    const tab=button(ui(diaryActions[type]),()=>activate(type))
    partisanControls.append(tab)
    return [type,tab]
  })
  const compose = make('details','',{className:'hx-box hx-diary-compose'})
  const opener = make('summary','',{className:'hx-diary-opener'})
  const plus = make('span','',{className:'hx-diary-plus'})
  plus.setAttribute('aria-hidden','true')
  const newLabel = make('span')
  opener.append(plus,newLabel)
  const form = make('form')
  compose.append(opener,form)
  const builtGroups = diaryVehicleGroups(state.faction,'built')
  const destroyedGroups = diaryVehicleGroups(state.faction,'destroyed')
  let stolenGroups
  const groupsForAction = () => {
    if (diaryAction==='stolen') return stolenGroups??=diaryVehicleGroups(state.faction,'stolen')
    return diaryAction==='built' ? builtGroups : destroyedGroups
  }
  const field = make('div','',{className:'hx-diary-vehicle'})
  const label = make('span',ui("Vehículo o estructura"),{id:'hx-diary-vehicle-label'})
  const pickHost = make('div')
  const title = make('input','',{placeholder:ui("Nombre para el registro"),maxLength:80,disabled:true,hidden:true})
  title.setAttribute('aria-label',ui("Nombre manual"))
  let manual = false
  let picker
  const alternate = button(ui("Escribir otro nombre"), () => {
    manual = !manual
    picker.close()
    pickHost.hidden = manual
    title.hidden = title.disabled = !manual
    title.required = manual
    alternate.textContent = manual ? ui("Volver al catálogo") : ui("Escribir otro nombre")
    if (manual) title.focus()
    else pickHost.querySelector('button')?.focus()
  },'hx-diary-alternate')
  field.append(label,pickHost,title,alternate)
  function mountDiaryPicker() {
    picker = mountVehiclePicker(pickHost,groupsForAction(),{
      labelledBy:label.id,requireSelection:true,foldGroups:true,closeOnPick:true,
      emptyLabel:diaryAction==='stolen'?ui("Elegir vehículo"):ui("Elegir vehículo o estructura"),searchLabel:ui('Buscar nombre o tipo en español o inglés'),
    })
  }
  mountDiaryPicker()
  const quantity = make('input','',{type:'number',value:'1',min:'1',max:'9999',step:'1',required:true})
  const world = select([['able',ui("ABLE (principal)")],['charlie','CHARLIE']],'able')
  const war = make('input','',{type:'text',inputMode:'numeric',pattern:'[0-9]{1,6}',value:warId,required:true,maxLength:6,placeholder:ui("Número de guerra")})
  const note = make('input','',{placeholder:ui("Ej.: Terminus, con el regimiento"),maxLength:200})
  const submit = make('button','',{type:'submit',className:'hx-primary'})
  const numbers = {able:warId,charlie:''}
  war.addEventListener('input',()=>{numbers[world.value]=war.value})
  world.addEventListener('change',()=>{war.value=numbers[world.value]??''})
  form.append(field,control(ui("Cantidad"),quantity),control(ui("Servidor"),world),control(ui("Número de guerra"),war),control(ui("Nota opcional"),note),submit)
  form.addEventListener('submit',async event=>{
    event.preventDefault()
    if (submit.disabled) return
    const n = Number(quantity.value)
    const name = diaryEntryName({manual,customName:title.value,vehicleKey:picker.value,groups:groupsForAction()})
    const warNumber = parseDiaryWar(war.value)
    if (!name || !Number.isInteger(n) || n<1 || n>9999 || !warNumber) {
      notice(ui("Elige qué quieres registrar e indica una cantidad del 1 al 9.999 y un número de guerra válido."))
      return
    }
    const e = {id:uid(),world:world.value,war:warNumber,name,quantity:n,type:diaryAction,notes:note.value.trim(),at:new Date().toISOString()}
    submit.disabled = true
    if (await commit(next=>{(next.diary ??= []).push(e)})) {
      notice(ui('Registro guardado en {world} · Guerra {war}.',{world:diaryWorlds[e.world],war:e.war}))
    } else submit.disabled = false
  })
  const overview = make('h2',ui("Recuento total"))
  const summaryValue = make('strong')
  const summary = make('div','',{className:'hx-diary-summary-row'})
  summary.append(overview,summaryValue)
  const warOption = select([], '')
  const cards = make('div','',{className:'hx-diary-cards'})
  const records = make('div')
  const paint = () => {
    const partisan = isPartisan(diaryAction)
    const copy = diaryCopy[diaryAction]
    for (const [type,tab] of tabs) tab.setAttribute('aria-pressed',String(type===(partisan?'partisan':diaryAction)))
    partisanControls.hidden=!partisan
    for (const [type,tab] of partisanTabs) tab.setAttribute('aria-pressed',String(type===diaryAction))
    label.textContent=diaryAction==='stolen'?ui("Vehículo"):ui("Vehículo o estructura")
    newLabel.textContent = ui(copy.opener)
    submit.textContent = ui(copy.submit)
    const options = diaryFilterOptions(entries,warId,diaryAction)
    warOption.replaceChildren(...options.map(([value,label])=>make('option',label,{value})))
    const scope = diaryScopes[diaryAction]
    warOption.value = options.some(([key])=>key===scope)?scope:allDiaryWars
    diaryScopes[diaryAction]=warOption.value
    const list = diaryHistory(entries,diaryAction,warOption.value,warId)
    const totals = diaryTotals(list,builtGroups)
    summaryValue.textContent = `${formatUI(totals.total)} ${ui(totals.total===1?diarySingular[diaryAction]:diaryActions[diaryAction]).toLowerCase()}`
    cards.replaceChildren()
    if (!totals.cards.length) cards.append(make('p',ui(copy.empty)))
    for (const item of totals.cards) {
      const tile = make('div','',{className:'hx-diary-card'})
      const icon = item.icon || depotIconFor(item.name,'unidad','Vehicles')
      const remove = button('−',()=>confirmDiaryRemoval(host,item.records,item.name,commit,notice),'hx-diary-card-remove')
      remove.setAttribute('aria-label',ui('Eliminar registro de {name}',{name:item.name}))
      remove.replaceChildren(make('span','−',{className:'hx-diary-remove-mark'}))
      const art = make('div','',{className:'hx-diary-card-art'})
      const amount = formatUI(item.quantity)
      art.append(
        make('img','',{src:depotIconSource(icon),alt:'',width:128,height:96,loading:'lazy',decoding:'async'}),
        make('strong',amount,{className:'hx-diary-number'+(amount.length>3?' hx-diary-number-wide':'')}),
      )
      tile.append(remove,art,make('span',item.name,{className:'hx-diary-model'}))
      cards.append(tile)
    }
    records.replaceChildren()
    if (!list.length) records.append(make('p',ui("No hay registros con este filtro.")))
    for (const e of list) {
      const entry = make('div','',{className:'hx-event'})
      const body = make('div')
      const icon = specificItemIcon(e.name)
      const title = make('strong',diaryQty(e)+' × '+e.name,{className:icon?'item-name-icon':''})
      if(icon) title.append(make('img','',{src:depotIconSource(icon),alt:'',width:22,height:22,loading:'lazy',decoding:'async'}))
      body.append(title,make('small',diaryWorlds[diaryWorld(e)]+ui(" · Guerra ")+e.war+' · '+dateLabel(e.at)))
      if (e.notes) body.append(make('p',e.notes))
      const remove = button(ui("Eliminar"),()=>confirmDiaryRemoval(host,[e],e.name,commit,notice))
      entry.append(body,remove)
      records.append(entry)
    }
  }
  warOption.addEventListener('change',()=>{diaryScopes[diaryAction]=warOption.value;paint()})
  host.append(switcher,partisanControls,compose,panel(summary,control(ui("Filtrar por guerra"),warOption),cards),panel(make('h2',ui("Historial")),records))
  paint()
}
function mapRing(layer,range,point,extent){
  layer.replaceChildren()
  if(!range)return
  for(const [index,radius] of [range.max,range.min].entries()){
    if(!radius)continue
    const {width,height}=ringSize(radius,extent)
    const ring=make('span','',{className:'hx-map-ring'})
    ring.dataset.mode=range.kind
    if(index)ring.dataset.inner=''
    ring.style.left=100*point.x+'%'
    ring.style.top=100*point.y+'%'
    ring.style.width=width+'%'
    ring.style.height=height+'%'
    layer.append(ring)
  }
}
function runwayNode(tag,attributes){
  const node=document.createElementNS('http://www.w3.org/2000/svg',tag)
  for(const [name,value] of Object.entries(attributes))node.setAttribute(name,String(value))
  return node
}
function territoryLayer(){
  return runwayNode('svg',{class:'hx-map-territory',viewBox:'0 0 1 1',preserveAspectRatio:'none','aria-hidden':'true'})
}
const drawnTerritory=new WeakMap()
function paintTerritory(layer,zones,regionCenter){
  const signature=showTerritory?JSON.stringify(zones):''
  if(drawnTerritory.get(layer)===signature)return
  drawnTerritory.set(layer,signature)
  const paths=showTerritory?zones.map(zone=>{
    const points=zone.points.map(p=>regionCenter?overviewProjection(p,regionCenter).point:p)
    return runwayNode('polygon',{points:points.map(p=>p.x.toFixed(7)+','+p.y.toFixed(7)).join(' '),
      'data-team':zone.team,'data-zone':zone.name,'vector-effect':'non-scaling-stroke'})
  }):[]
  layer.replaceChildren(...paths)
}
function territoryKey(onChange){
  const label=make('label','',{className:'hx-territory-option'})
  const tick=make('input','',{type:'checkbox',checked:showTerritory})
  label.append(tick,make('span',ui("Control territorial por zonas")))
  tick.addEventListener('change',()=>{showTerritory=tick.checked;onChange()})
  const legend=make('div','',{className:'hx-territory-legend'})
  for(const [key,name] of Object.entries(territoryTeams)){
    const swatch=make('span',name)
    swatch.dataset.team=key
    legend.append(swatch)
  }
  return row(label,legend)
}
const mapIds=value=>(Array.isArray(value)?value:[]).filter(id=>typeof id==='string'&&/^[a-zA-Z0-9]+$/.test(id)&&!id.startsWith('HomeRegion'))
function fitVisibleLabels(layer,viewport,padding,clip){
  if(layer.hidden||!viewport.clientWidth)return
  const labels=[...layer.children]
  const visible=labelsThatFit(labels.map(el=>el.getBoundingClientRect()),padding,clip?viewport.getBoundingClientRect():null)
  for(const [i,label] of labels.entries()){
    const visibility=visible[i]?'visible':'hidden'
    if(label.style.visibility!==visibility)label.style.visibility=visibility
  }
}
function queueLabelLayout(viewport,fn){
  let pending=false
  return ()=>{
    if(pending)return
    pending=true
    requestAnimationFrame(()=>{pending=false;if(viewport.isConnected)fn()})
  }
}
const compactLabels=viewport=>viewport.clientWidth<=520
function mapView(host,state,commit,notice,startingMode='global') {
  host.append(make('h1',ui("Mapa logístico")),make('p',ui("Consulta el mapa público de ABLE. Verás campos, minas e instalaciones, pero no sus inventarios ni cuántos recursos quedan.")))
  const status = make('p',ui("Cargando regiones…"),{role:'status'})
  const liveTip=make('small',ui("El mapa busca cambios cada minuto mientras está en pantalla. El control territorial es aproximado."))
  const regions = make('select','',{disabled:true})
  const filters = select([['all',ui("Todo")],['resource',ui("Recursos")],['building',ui("Edificios")],['pin',ui("Mis chinchetas")]],filter)
  const rangeWar=()=>String(war?.warNumber??state.war)
  const selectedRange=()=>activeMapRange?.region===selected&&activeMapRange.war===rangeWar()?activeMapRange:null
  let measurePoints=[]
  let measuring=false
  let currentData = null
  let overviewOpen = startingMode!=='region'
  let refreshId = 0
  let controllerId = 0
  let redrawRegion=null
  let redrawAtlas=null
  let atlasLoading=null
  let refreshRunning=false
  let refreshResumed=false
  let war = cache.get('/war')?.val??null
  let warFresh = false
  let activeRegions=mapIds(cache.get('/maps')?.val)
  let drawScore=null
  let priorRegion = selected
  let openedRegion = false
  const chartCard = panel()
  const pinCard = panel()
  const summary = panel()
  const chartCol = make('div','',{className:'hx-map-layout'})
  chartCol.append(chartCard,summary)
  const controls = panel(row(control(ui("Región"),regions),control(ui("Mostrar"),filters),
    button(ui("Actualizar"),()=>refresh(true),'hx-primary')),status,liveTip,officialLink())
  host.append(controls,chartCol,pinCard)
  function setTerritoryOpacity(){
    const {fill,outline}=opacityValues(savedFactionOpacity)
    host.style.setProperty('--hx-faction-opacity',String(fill))
    host.style.setProperty('--hx-faction-outline',String(outline))
  }
  setTerritoryOpacity()

  function mapHeader(title,extra){
    const header=make('div','',{className:'hx-map-header'})
    const opacity=make('input','',{type:'range',min:'0',max:'100',value:String(savedFactionOpacity)})
    const label=make('span',ui("Intensidad del color territorial"))
    const value=make('strong',savedFactionOpacity+' %')
    const control=make('label','',{className:'hx-map-opacity'})
    control.append(row(label,value),opacity)
    opacity.setAttribute('aria-label',ui("Intensidad del color territorial"))
    opacity.setAttribute('aria-valuetext',savedFactionOpacity+' %')
    opacity.addEventListener('input',()=>{
      savedFactionOpacity=factionOpacity(opacity.value)
      setTerritoryOpacity()
      value.textContent=savedFactionOpacity+' %'
      opacity.setAttribute('aria-valuetext',value.textContent)
      try{localStorage.setItem(factionOpacityKey,String(savedFactionOpacity))}catch{}
    })
    header.append(row(make('h2',title),...(extra?[extra]:[])),control)
    return header
  }

  function scoreboard(){
    const board=make('div','',{className:'hx-war-board'})
    const top=make('div','',{className:'hx-war-vp',role:'group',ariaLabel:ui("Marcador global de ABLE")})
    const target=make('small','',{className:'hx-war-target'})
    const sides=make('div','',{className:'hx-war-sides'})
    const detail=make('small','',{className:'hx-war-note'})
    const parts={}
    for(const [team,name] of [['colonial','Colonial'],['warden','Warden']]){
      const motto=make('span',name,{className:'hx-war-team-name'})
      const score=make('strong','—',{className:'hx-war-points'})
      const crest=make('img','',{src:'./depot-icons/faction-'+team+'.svg',alt:'',width:32,height:32})
      const side=make('div','',{className:'hx-war-side'})
      side.dataset.team=team
      side.append(crest,motto,score)
      top.append(side)
      const breakdown=make('div','',{className:'hx-war-structures',role:'group',ariaLabel:ui('Superestructuras de {name}',{name})})
      breakdown.dataset.team=team
      const total=make('strong',ui("— superestructuras"))
      const chips=make('div','',{className:'hx-war-structure-chips'})
      const counts=new Map()
      for(const {key,label,icon} of publicSuperstructures){
        const chip=make('span','',{className:'hx-war-structure-chip',title:ui(label)})
        const n=make('span','—')
        const id={storm:59,intel:60,weather:83,radar:90,rocket:37}[key]
        const art=make('img','',{alt:ui(label),width:20,height:20})
        const fallback='./depot-icons/'+icon+'.svg'
        art.addEventListener('error',()=>{art.src=fallback},{once:true})
        art.src=mapIconPath(id)??fallback
        chip.append(art,n)
        counts.set(key,n)
        chips.append(chip)
      }
      breakdown.append(total,chips)
      sides.append(breakdown)
      parts[team]={score,total,counts}
    }
    board.append(top,target,sides,detail)
    drawScore=()=>{
      const snapshot=warScore(activeRegions,mapWarData,war,warFresh)
      for(const [team,{score,total,counts}] of Object.entries(parts)){
        const v=snapshot[team]
        score.textContent=snapshot.covered?v.vp:'—'
        total.textContent=snapshot.covered?ui(v.total===1?'{count} superestructura pública':'{count} superestructuras públicas',{count:formatUI(v.total)}):ui("— superestructuras públicas")
        for(const [key,n] of counts)n.textContent=snapshot.covered?v.structures[key]:'—'
      }
      target.textContent=ui("Puntos de victoria")+(snapshot.needed===null?'':ui(' · {count} para ganar',{count:formatUI(snapshot.needed)}))
      detail.textContent=(!snapshot.covered?ui('Esperando datos de ABLE.')+' ':ui('{covered} de {total} regiones consultadas',{covered:snapshot.covered,total:snapshot.regions})+(snapshot.stale?ui(' · {count} sin actualizar',{count:snapshot.stale}):'')+'. ')+
        (snapshot.hiddenOwners?ui('{count} sin facción identificada.',{count:snapshot.hiddenOwners})+' ':'')+
        ui("El recuento solo incluye las superestructuras que publica el mapa del juego.")
    }
    return board
  }

  function setStatus(v) {status.textContent = v}
  function mapTools(viewport,scene,region=null){
    const centre=region?overviewRegions[region]:null
    const canMeasure=!region||Boolean(centre)
    const ruler=runwayNode('svg',{class:'hx-map-ruler',viewBox:'0 0 1000 1000',preserveAspectRatio:'none','aria-hidden':'true'})
    const line=runwayNode('line',{'vector-effect':'non-scaling-stroke'})
    ruler.append(line)
    const points=make('div','',{className:'hx-ruler-points'})
    const distanceTag=make('output','',{className:'hx-ruler-distance',ariaLive:'off'})
    distanceTag.setAttribute('aria-hidden','true')
    scene.append(ruler,points)
    points.append(distanceTag)
    const info=make('small','',{className:'hx-map-tool-status',ariaLive:'polite'})
    const measure=button(ui('Medir'),()=>{
      measuring=!measuring
      paintRuler()
      if(measuring)viewport.focus({preventScroll:true})
    })
    measure.setAttribute('aria-label',ui('Medir distancia en el mapa'))
    measure.disabled=!canMeasure
    const clear=button(ui('Borrar medida'),()=>{measurePoints=[];paintRuler();measure.focus()})
    const bar=row(measure,clear)
    const label=(index)=>index===0?'A':'B'
    const handles=[0,1].map(index=>{
      const handle=make('button',label(index),{type:'button',hidden:true,className:'hx-ruler-handle'})
      const name=ui('Mover punto {name}',{name:label(index)})
      handle.setAttribute('aria-label',name);handle.title=name
      let activePointer=null
      handle.addEventListener('pointerdown',event=>{
        if(event.button!==0||!measuring||!measurePoints[index])return
        event.stopPropagation()
        activePointer=event.pointerId
        handle.setPointerCapture?.(activePointer)
        handle.classList.add('hx-ruler-moving')
      })
      handle.addEventListener('pointermove',event=>{
        if(event.pointerId!==activePointer)return
        event.stopPropagation()
        const bounds=scene.getBoundingClientRect()
        const view=viewport.getBoundingClientRect()
        if(!bounds.width||!bounds.height)return
        const local=pointInScene(event.clientX,event.clientY,bounds,view)
        reposition(index,local,true)
      })
      function finish(event){
        if(event.pointerId!==activePointer)return
        event.stopPropagation()
        activePointer=null
        handle.classList.remove('hx-ruler-moving')
        paintRuler()
      }
      for(const type of ['pointerup','pointercancel','lostpointercapture'])handle.addEventListener(type,finish)
      handle.addEventListener('keydown',event=>{
        const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key]
        if(!dir||!measurePoints[index])return
        const p=fromWorld(measurePoints[index],centre),step=event.shiftKey ? .02 : .004
        event.preventDefault()
        reposition(index,{x:p.x+dir[0]*step,y:p.y+dir[1]*step})
      })
      points.append(handle)
      return handle
    })
    function reposition(index,local,moving=false){
      const world=toWorld({x:Math.min(1,Math.max(0,local.x)),y:Math.min(1,Math.max(0,local.y))},centre)
      measurePoints=moveRulerPoint(measurePoints,index,world)
      paintRuler(moving)
    }
    function place(el,p){
      el.style.left=p.x*100+'%'
      el.style.top=p.y*100+'%'
    }
    function paintRuler(moving=false){
      const active=measuring&&canMeasure
      measure.setAttribute('aria-pressed',String(active))
      viewport.classList.toggle('hx-ruler-active',active)
      clear.hidden=!active||!measurePoints.length
      info.hidden=!active
      info.classList.toggle('hx-ruler-announcement',active&&measurePoints.length===2)
      const projected=measurePoints.map(p=>fromWorld(p,centre))
      ruler.style.visibility=active&&projected.length===2?'visible':'hidden'
      distanceTag.hidden=!(active&&projected.length===2)
      for(const [index,handle] of handles.entries()){
        const p=projected[index]
        handle.hidden=!active||!p||p.x<-.00001||p.y<-.00001||p.x>1.00001||p.y>1.00001
        if(!handle.hidden)place(handle,p)
      }
      if(!active){info.textContent='';return}
      if(projected.length===2){
        const m=mapDistance(...measurePoints),[a,b]=projected
        const distance=(m>=1000?formatUI(Math.round(m/10)/100)+' km':formatUI(Math.round(m/5)*5)+' m')
        const mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2}
        for(const [k,v] of Object.entries({x1:a.x*1000,y1:a.y*1000,x2:b.x*1000,y2:b.y*1000}))line.setAttribute(k,String(v))
        distanceTag.textContent='≈ '+distance
        place(distanceTag,mid)
        if(!moving)info.textContent=ui('Distancia en línea recta: {distance}. Puedes arrastrar A o B para editarla.',{distance})
      }else info.textContent=ui(measurePoints.length?'Marca el punto B. Puedes cambiar de región y seguir midiendo.':'Marca el punto A en el mapa. Con teclado, mueve el mapa y pulsa Intro para marcar el centro.')
    }
    const container=make('section','',{className:'hx-map-tools'})
    container.append(bar,info)
    paintRuler()
    return {container,picking:()=>measuring&&canMeasure,mark:p=>{
      if(!measuring||!canMeasure)return false
      measurePoints=advanceRuler(measurePoints,toWorld(p,centre))
      paintRuler();return true
    }}
  }

  function paint() {
    chartCard.replaceChildren()
    pinCard.replaceChildren()
    summary.replaceChildren()
    drawScore=null
    if (!selected) return
    regions.value=overviewOpen?'':selected
    summary.hidden=overviewOpen
    pinCard.hidden=overviewOpen
    chartCol.classList.toggle('hx-map-atlas-layout',overviewOpen)
    host.dataset.mapMode=overviewOpen?'global':'region'
    if(overviewOpen){
      paintOverview()
      return
    }
    const pins = (Array.isArray(state.pins)?state.pins:[]).filter(p=>p?.region===selected && p?.war===String(war?.warNumber ?? state.war))
    let marks = currentData?.markers ?? []
    const region=selected
    openedRegion=true
    chartCard.append(mapHeader(nice(region),button(ui("Ver todo el mapa"),()=>{overviewOpen=true;paint();updateAtlas()})))
    const chart = make('div','',{className:'hx-chart hx-map-regional',role:'region',tabIndex:0,ariaLabel:ui('Mapa de {name}',{name:nice(region)})})
    const scene = make('div','',{className:'hx-map-scene'})
    const terrain=terrainForRegion(region)
    const terrainStatus=make('small',terrain?ui("Norte arriba. Rueda para acercar; pulsa la rueda y arrastra para mover."):ui("No hay terreno disponible para esta región. Los puntos públicos siguen visibles."),{className:terrain?'hx-map-desktop-help':''})
    const touchTip=make('small',ui("Pellizca con dos dedos o usa + para acercar. Arrastra con un dedo para mover el mapa."),{className:'hx-map-touch-help'})
    if(terrain){
      const img=make('img','',{className:'hx-map-terrain',alt:'',draggable:false,decoding:'async'})
      img.addEventListener('error',()=>{img.remove();terrainStatus.classList.remove('hx-map-desktop-help');terrainStatus.textContent=ui("No se pudo cargar el terreno. Los puntos públicos siguen visibles.")},{once:true})
      img.src=terrain
      scene.append(img)
    }
    const positionLayer=make('div','',{className:'hx-map-positions'})
    const draftMarker=make('span','+',{className:'hx-map-draft'})
    draftMarker.setAttribute('aria-hidden','true')
    const names=make('div','',{className:'hx-map-town-labels',hidden:!showTownNames})
    names.setAttribute('aria-hidden','true')
    const fitRegional=queueLabelLayout(chart,()=>{
      if(compactLabels(chart))fitVisibleLabels(names,chart,5,true)
      else for(const label of names.children)label.style.removeProperty('visibility')
    })
    function paintNames(towns,important){
      names.replaceChildren()
      const major=new Set(important.map(p=>p.x+':'+p.y))
      const priority=town=>major.has(town.x+':'+town.y)?1:0
      for(const town of [...towns].sort((a,b)=>priority(b)-priority(a))){
        const label=make('span',town.text)
        if(major.has(town.x+':'+town.y))label.dataset.important='true'
        position(label,town)
        names.append(label)
      }
      fitRegional()
    }
    const territory=territoryLayer()
    const drawTerritory=()=>paintTerritory(territory,currentData?.zones??[])
    paintNames(currentData?.towns??[],currentData?.important??[])
    drawTerritory()
    const rings=make('div','',{className:'hx-map-rings',ariaHidden:'true'})
    const runwayLayer=runwayNode('svg',{class:'hx-map-runways',viewBox:'0 0 '+mapRunwayShape.width+' '+mapRunwayShape.height,preserveAspectRatio:'none','aria-hidden':'true'})
    scene.append(territory,names,rings,runwayLayer,positionLayer,draftMarker)
    chart.append(scene)
    const tools=mapTools(chart,scene,region)
    const selectedButton = make('output',ui("Selecciona un punto para ver el nombre."),{ariaLive:'polite'})
    const rangeDetails=make('div','',{className:'hx-map-range-details',hidden:true})
    const runwayDetails=make('div','',{className:'hx-runway-details',hidden:true})
    const pinInfo = make('small')
    function position(el,point){
      el.style.left=100*point.x+'%'
      el.style.top=100*point.y+'%'
    }
    function paintDraft(){
      draftMarker.hidden=!coordinates
      if(coordinates)position(draftMarker,coordinates)
      pinInfo.textContent=coordinates?ui('Posición marcada: {x}, {y}',{x:Math.round(coordinates.x*100)+'% E',y:Math.round(coordinates.y*100)+'% S'}):ui("Para poner la chincheta en el mapa, elige un punto vacío. Si no eliges uno, solo aparecerá en tu lista.")
    }
    const zoomLabel=make('span','100 %',{className:'hx-map-zoom'})
    const zoomPlus=button('+',()=>viewer.zoom(1.35))
    zoomPlus.setAttribute('aria-label',ui("Acercar mapa"))
    const zoomMinus=button('−',()=>viewer.zoom(1/1.35))
    zoomMinus.setAttribute('aria-label',ui("Alejar mapa"))
    chartCard.append(terrainStatus,touchTip,row(zoomMinus,zoomLabel,zoomPlus,button(ui("Centrar mapa"),()=>viewer.reset())),tools.container,chart,selectedButton,rangeDetails,runwayDetails,territoryKey(drawTerritory))
    if(terrain){
      const credit=make('small')
      credit.append(document.createTextNode(terrainAttribution.text+' · '),
        make('a','Fuente',{href:terrainAttribution.source,target:'_blank',rel:'noopener noreferrer'}),
        document.createTextNode(' · '),
        make('a',terrainAttribution.licenseName,{href:terrainAttribution.license,target:'_blank',rel:'noopener noreferrer'}))
      chartCard.append(credit)
    }
    chartCard.append(mapIconCredit())
    const viewer = mountMapViewport(chart,scene,{camera:mapCameras.get(region),
      onCamera:cam=>{mapCameras.set(region,cam);if(compactLabels(chart))fitRegional()},
      onScale:scale=>{zoomLabel.textContent=Math.round(scale*100)+' %';zoomPlus.disabled=scale>=6;zoomMinus.disabled=scale<=1;names.classList.toggle('hx-regional-labels-far',scale<1.6);fitRegional()},
      pickingPoint:tools.picking,onPosition:point=>{if(!tools.mark(point)){coordinates=point;paintDraft()}}})
    paintDraft()
    const heading=make('h2',ui("Puntos públicos"))
    const typeControls=make('fieldset','',{className:'hx-map-type-controls'})
    typeControls.append(make('legend',ui("Mostrar en el mapa")))
    const types=Object.entries(mapMarkerTypes).map(([id,m])=>({...m,iconType:Number(id)})).filter(m=>filter==='all'||filter===m.group)
      .sort((a,b)=>a.group===b.group?(Number(a.secondary)-Number(b.secondary)||a.name.localeCompare(b.name,'es')):a.group==='resource'?-1:1)
    function toggle(labelText,checked,change,iconInfo){
      const label=make('label','',{className:'hx-map-type'})
      const input=make('input','',{type:'checkbox',checked})
      const caption=make('span','',{className:'item-name-icon'})
      caption.append(make('span',labelText))
      if(iconInfo)addIcon(caption,iconInfo)
      label.append(input,caption)
      input.addEventListener('change',()=>change(input.checked))
      return label
    }
    function clearMapRange(){
      activeMapRange=null
      paintRange()
    }
    function pickMapRange(point,range,caption,type){
      if(!range){clearMapRange();return}
      const location=selectedRange()
      if(location&&location.caption===caption&&location.x===point.x&&location.y===point.y){clearMapRange();return}
      activeMapRange={x:point.x,y:point.y,region,war:rangeWar(),range,caption,type,id:point.id}
      paintRange()
    }
    function paintRange(){
      const current=selectedRange()
      const eligible=current&&showMapRings&&(current.type==='pin'
        ?((filter==='all'||filter==='pin')&&pins.some(p=>p.id===current.id&&!hiddenPinTypes.has(pinTypeKey(p))))
        :(visibleType(current.type)&&marks.some(m=>m.name===current.type&&m.x===current.x&&m.y===current.y)))
      rangeDetails.replaceChildren()
      rangeDetails.hidden=!eligible
      mapRing(rings,eligible?current.range:null,current)
      if(!eligible)return
      const {range}=current
      rangeDetails.append(make('strong',ui(range.label),{dir:'auto'}),make('small',ui(range.note)))
      const actions=row(button(ui("Ver rango en mapa global"),()=>{overviewOpen=true;paint();updateAtlas()}),button(ui("Quitar rango"),clearMapRange))
      if(range.source)actions.append(make('a',ui("Fuente del alcance"),{href:range.source,target:'_blank',rel:'noopener noreferrer'}))
      rangeDetails.append(actions)
    }
    const visibleType = name => !hiddenMapTypes.has(name)&&types.some(t=>t.name===name)
    const activeRunwayMatch = (m) => activeRunway?.region===region&&activeRunway.war===rangeWar()
      && activeRunway.x===m.x&&activeRunway.y===m.y
    function pickPublicPoint(m,caption){
      selectedButton.textContent=caption
      if(m.runway){
        activeRunway=activeRunwayMatch(m)?null:{region,war:rangeWar(),x:m.x,y:m.y}
        if(activeRunway)viewer.center(m,2.4)
        clearMapRange()
      }else{
        activeRunway=null
        pickMapRange(m,mapRanges[m.rangeKey],caption,m.name)
      }
      paintRunways()
    }
    function paintRunways(){
      runwayLayer.replaceChildren()
      runwayDetails.replaceChildren()
      const visible=marks.filter(m=>m.runway&&visibleType(m.name))
      const selection=visible.find(activeRunwayMatch)
      for(const m of visible){
        const axis=runwayAxis(region,m)
        if(!axis)continue
        const {a,b}=axis
        const line={x1:a.x,y1:a.y,x2:b.x,y2:b.y}
        runwayLayer.append(runwayNode('line',{...line,class:'hx-runway-edge'}),
          runwayNode('line',{...line,class:'hx-runway-bed'}),
          runwayNode('line',{...line,class:'hx-runway-axis'}))
      }
      runwayDetails.hidden=!selection
      if(!selection)return
      const axis=runwayAxis(region,selection)
      if(!axis){
        runwayDetails.append(make('strong',ui("Pista localizada · orientación sin confirmar")),
          make('small',ui("El mapa del juego indica dónde está la pista, pero no su orientación. No mostramos las aproximaciones hasta verificar ambos extremos.")))
        return
      }
      const close=button(ui("Quitar aproximación"),()=>{activeRunway=null;paintRunways()})
      runwayDetails.append(make('strong',showApproaches?ui("Aproximación visual por ambos extremos"):ui("Aproximaciones desactivadas en Capas")),
        make('small',ui("Eje trazado sobre el terreno de Foxhole. Los conos son orientativos: no comprueban obstáculos, daños, tráfico ni control de la pista.")),close)
      if(region==='KingsCageHex')runwayDetails.append(make('small',ui("Scarlethold fue reubicada. La línea marca la pista nueva, aunque el terreno de fondo todavía muestre el terreno anterior.")))
      if(!showApproaches)return
      for(const path of approachPaths(axis)){
        runwayLayer.prepend(runwayNode('polygon',{points:path.points.map(p=>p.join(',')).join(' '),class:'hx-runway-cone'}))
        const [[x1,y1],[x2,y2]]=path.guide
        runwayLayer.append(runwayNode('line',{x1,y1,x2,y2,class:'hx-runway-guide'}))
        const dx=x2-x1,dy=y2-y1,l=Math.hypot(dx,dy),ux=dx/l,uy=dy/l
        runwayLayer.append(runwayNode('polygon',{class:'hx-runway-tip',points:[[x2,y2],[x2-ux*8-uy*4,y2-uy*8+ux*4],[x2-ux*8+uy*4,y2-uy*8-ux*4]].map(p=>p.join(',')).join(' ')}))
      }
    }


    function addIcon(node,m){
      if(!m.icon)return
      const fallback='./depot-icons/'+m.icon+'.svg'
      const original=mapDisplayIconPath(m.iconType)
      const icon=make('img','',{alt:'',width:22,height:22,loading:'lazy',decoding:'async',draggable:false})
      if(original){
        icon.dataset.mapArt='original'
        icon.addEventListener('error',()=>{delete icon.dataset.mapArt;icon.src=fallback},{once:true})
      }
      icon.src=original??fallback
      const teamStyle=markerArtworkFaction(m)
      if(teamStyle)icon.dataset.iconFaction=teamStyle
      node.append(icon)
    }
    for(const entry of types){
      typeControls.append(toggle(ui(entry.name),!hiddenMapTypes.has(entry.name),checked=>{
        if(checked)hiddenMapTypes.delete(entry.name)
        else hiddenMapTypes.add(entry.name)
        paintPoints()
      },entry))
    }
    const extraControls=make('fieldset','',{className:'hx-map-type-controls'})
    extraControls.append(make('legend',ui("Capas")))
    extraControls.append(toggle(ui("Nombres de ciudades"),showTownNames,checked=>{showTownNames=checked;names.hidden=!checked;fitRegional()}))
    extraControls.append(toggle(ui("Anillos de alcance"),showMapRings,checked=>{showMapRings=checked;paintRange()}))
    extraControls.append(toggle(ui("Conos de aproximación"),showApproaches,checked=>{showApproaches=checked;paintRunways()}))
    const pinControls=make('fieldset','',{className:'hx-map-type-controls'})
    pinControls.append(make('legend',ui("Tipos de chincheta visibles")))
    for(const [key,def] of Object.entries({...pinTypes,...(pins.some(p=>pinTypeKey(p)==='legacy')?{legacy:legacyPinType}:{})})){
      pinControls.append(toggle(def.symbol+' '+ui(def.name),!hiddenPinTypes.has(key),checked=>{
        if(checked)hiddenPinTypes.delete(key)
        else hiddenPinTypes.add(key)
        paintPoints()
      }))
    }
    const list=make('ul','',{className:'hx-location-list'})
    const noPoints = make('p')
    summary.append(heading)
    if(types.length)summary.append(typeControls)
    summary.append(extraControls,make('small',ui("Borde roto: edificio sin facción indicada.")))
    if(filter==='all'||filter==='pin')summary.append(pinControls)
    summary.append(list,noPoints)
    function paintPoints(){
      positionLayer.replaceChildren()
      list.replaceChildren()
      const visible=marks.filter(m=>visibleType(m.name))
      for(const [i,m] of visible.entries()){
        const caption=ui(m.name)+(m.near?ui(" · Cerca de ")+m.near:'')+' · '+ui(m.team)
        const mark=button(m.icon?'':m.group==='resource'?'◆':'■',()=>pickPublicPoint(m,caption),'hx-marker hx-'+m.group+(m.runway?' hx-runway-marker':''))
        addIcon(mark,m)
        mark.setAttribute('aria-label',caption)
        mark.title=caption
        if(m.team==='Colonial'||m.team==='Warden')mark.dataset.mapTeam=m.team
        else if(markerFactionStyle(m)==='unassigned')mark.dataset.mapTeam='unassigned'
        mark.tabIndex=i<36?0:-1
        position(mark,m)
        positionLayer.append(mark)
      }
      for(const p of pins){
        const key=pinTypeKey(p)
        if((filter!=='all'&&filter!=='pin')||hiddenPinTypes.has(key))continue
        if(!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>1||p.y<0||p.y>1)continue
        const kind=pinTypes[key]??legacyPinType
        const range=pinRange(p)
        const caption=p.name+' · '+ui(kind.name)+(range&&p.structure?' · '+range.name:'')+ui(" · Anotación personal")
        const mark=button(range?.icon?'':kind.symbol,()=>{
          selectedButton.textContent=caption
          activeRunway=null
          pickMapRange(p,range,caption,'pin')
          paintRunways()
        },'hx-marker hx-pin')
        if(range?.icon)addIcon(mark,range)
        mark.dataset.pinType=key
        mark.title=caption
        mark.setAttribute('aria-label',p.name)
        position(mark,p)
        positionLayer.append(mark)
      }
      for(const m of visible.sort((a,b)=>a.name.localeCompare(b.name)||a.near.localeCompare(b.near))){
        const item=make('li')
        const name=make('span','',{className:'item-name-icon'})
        name.append(make('strong',ui(m.name)))
        addIcon(name,m)
        const caption=[m.near?ui("Cerca de ")+m.near:'',ui(m.team)].filter(Boolean).join(' · ')
        const go=button('',()=>{viewer.center(m,m.runway?2.75:m.rangeKey?1.35:2.25);pickPublicPoint(m,ui(m.name)+' · '+caption)},'hx-map-point')
        go.append(name,make('small',caption))
        item.append(go)
        list.append(item)
      }
      paintRange()
      paintRunways()
      heading.textContent=ui('Puntos públicos ({count})',{count:formatUI(visible.length)})
      noPoints.hidden=!!visible.length
      noPoints.textContent=filter==='pin'?ui("Estás viendo solo tus chinchetas."):ui("No hay puntos visibles con estos filtros.")
    }
    paintPoints()
    redrawRegion=next=>{
      if(!chart.isConnected||selected!==region||overviewOpen)return false
      marks=next?.markers??[]
      paintNames(next?.towns??[],next?.important??[])
      drawTerritory()
      paintPoints()
      return true
    }

    const form = make('form')
    const pinName = make('input','',{required:true,maxLength:80,placeholder:ui("Ej.: Mi fábrica o punto de carga")})
    const pinType=select(Object.entries(pinTypes).map(([id,t])=>[id,ui(t.name)]),'own')
    const structure=select([['',ui("Ninguna")],...Object.entries(mapRanges).map(([id,r])=>[id,r.name])],'')
    const radius=make('input','',{type:'number',inputMode:'numeric',min:1,max:10000,step:1,placeholder:ui("Opcional")})
    const radiusField=control(ui("Radio personalizado (m)"),radius)
    structure.addEventListener('change',()=>{radiusField.hidden=!!structure.value;radius.disabled=!!structure.value})
    form.append(control(ui("Nombre"),pinName),control(ui("Tipo de chincheta"),pinType),control(ui("Estructura observada"),structure),radiusField,make('button',ui("Añadir chincheta"),{type:'submit',className:'hx-primary'}))
    form.addEventListener('submit', async event=>{
      event.preventDefault()
      const name = pinName.value.trim()
      if (!name || name.length>80) {notice(ui("Escribe un nombre para tu chincheta."));return}
      const region = selected
      const type=pinType.value
      if(!Object.hasOwn(pinTypes,type))return
      const structureId=Object.hasOwn(mapRanges,structure.value)?structure.value:''
      const radiusValue=!structureId&&radius.value?radius.valueAsNumber:0
      if(radiusValue&&(!Number.isInteger(radiusValue)||radiusValue<1||radiusValue>10000))return
      if((structureId||radiusValue)&&!coordinates){notice(ui("Marca una posición en el mapa para guardar el alcance."));return}
      const p = {id:uid(),region,name,type,war:rangeWar(),...(coordinates ?? {}),...(structureId?{structure:structureId}:{}),...(radiusValue?{radius:radiusValue}:{})}
      if(await commit(next=>{(next.pins ??= []).push(p)}))notice(ui("Chincheta guardada en este dispositivo."))
    })
    pinCard.append(make('h2',ui("Mis chinchetas")),pinInfo,form)
    if (!pins.length) pinCard.append(make('p',ui("Aún no tienes chinchetas en esta región.")))
    for (const p of pins){
      const kind=pinTypes[pinTypeKey(p)]??legacyPinType
      const label=make('span',p.name)
      label.append(make('small',ui(kind.name)))
      const controls=row(label)
      if(Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1)controls.append(button(ui("Ver en mapa"),()=>{
        viewer.center(p)
        selectedButton.textContent=p.name+' · '+ui(kind.name)
        const range=pinRange(p)
        if(range)pickMapRange(p,range,p.name+' · '+ui(kind.name),'pin')
      }))
      controls.append(button(ui("Quitar"),async()=>{
        if(await commit(next=>{next.pins=(next.pins ?? []).filter(old=>old.id!==p.id)}))notice('Chincheta eliminada.')
      }))
      pinCard.append(controls)
    }
  }

  function paintOverview(){
    const atlas=make('div','',{className:'hx-chart hx-map-atlas',tabIndex:0,role:'region',ariaLabel:ui("Mapa global de Foxhole")})
    atlas.style.aspectRatio=overviewShape.join('/')
    const scene=make('div','',{className:'hx-map-scene'})
    const image=make('img','',{src:'./map-terrain/overview.webp',className:'hx-map-terrain',alt:'',draggable:false,decoding:'async'})
    const level=make('span','100 %',{className:'hx-map-zoom'})
    const help=make('small',ui("Elige un hexágono para abrir su terreno y sus puntos públicos."),{className:'hx-map-desktop-help'})
    const touchTip=make('small',ui("Toca cualquier parte de un hexágono para abrirlo. Pellizca para acercar y arrastra con un dedo para mover."),{className:'hx-map-touch-help'})
    image.addEventListener('error',()=>{image.remove();help.classList.remove('hx-map-desktop-help');help.textContent=ui("No se pudo cargar el terreno global. Puedes elegir región desde el desplegable o los puntos del visor.")},{once:true})
    const layers=new Map()
    const territory=territoryLayer()
    scene.append(image,territory)
    for(const option of regions.options){
      if(!overviewRegions[option.value])continue
      const group=runwayNode('g',{'data-region':option.value})
      layers.set(option.value,group)
      territory.append(group)
    }
    const globalNames=make('div','',{className:'hx-map-town-labels hx-map-global-labels',ariaHidden:'true'})
    let capitalSignature=null
    scene.append(globalNames)
    function fitCapitalNames(){
      globalNames.hidden=!showGlobalTownNames||atlas.clientWidth<1
      if(globalNames.hidden)return
      fitVisibleLabels(globalNames,atlas,8,compactLabels(atlas))
    }
    function drawCapitals(){
      const capitals=[]
      for(const [id] of layers){
        const places=(mapWarData.get(id)?.important??[]).filter(p=>p.victory)
        for(const p of places)capitals.push({...p,...overviewProjection(p,overviewRegions[id]).point})
      }
      const signature=JSON.stringify(capitals)
      if(capitalSignature===signature)return
      capitalSignature=signature
      globalNames.replaceChildren(...capitals.map(p=>{
        const el=make('span',p.text)
        el.style.left=100*p.x+'%'
        el.style.top=100*p.y+'%'
        return el
      }))
      fitCapitalNames()
    }
    const namesButton=button(ui("Ciudades de victoria"),()=>{
      showGlobalTownNames=!showGlobalTownNames
      namesButton.setAttribute('aria-pressed',String(showGlobalTownNames))
      fitCapitalNames()
    },'hx-map-city-toggle')
    namesButton.title=ui("Solo ciudades con punto de victoria; al alejar el mapa se ocultan los nombres que se solapan.")
    namesButton.setAttribute('aria-pressed',String(showGlobalTownNames))
    const atlasMessage=make('small',ui("Consultando zonas de la vista global…"))
    const draw=(key)=>{
      if(!atlas.isConnected)return
      if(key){
        const layer=layers.get(key)
        if(layer)paintTerritory(layer,mapWarData.get(key)?.zones??[],overviewRegions[key])
      }else for(const [id,layer] of layers)paintTerritory(layer,mapWarData.get(id)?.zones??[],overviewRegions[id])
      const ready=[...layers.keys()].filter(id=>mapWarData.get(id)?.available&&mapWarData.get(id)?.zones.length).length
      atlasMessage.textContent=ui('Control territorial: {ready} de {total} regiones con zonas disponibles.',{ready,total:layers.size})
      if(!key)drawCapitals()
    }
    redrawAtlas=draw
    for(const option of regions.options){
      const xy=overviewRegions[option.value]
      if(!xy)continue
      const mark=button('●',()=>openRegion(option.value),'hx-marker hx-map-region')
      mark.title=option.textContent
      mark.setAttribute('aria-label',ui('Abrir {name}',{name:option.textContent}))
      mark.style.left=100*xy.x+'%'
      mark.style.top=100*xy.y+'%'
      if(option.value===selected)mark.setAttribute('aria-current','location')
      scene.append(mark)
      const hex=button('',()=>openRegion(option.value),'hx-map-region-touch')
      hex.setAttribute('aria-label',ui('Abrir {name}',{name:option.textContent}))
      const {point:lo}=overviewProjection({x:0,y:0},xy)
      const {point:hi}=overviewProjection({x:1,y:1},xy)
      Object.assign(hex.style,{left:100*lo.x+'%',top:100*lo.y+'%',width:100*(hi.x-lo.x)+'%',height:100*(hi.y-lo.y)+'%'})
      if(openedRegion&&option.value===selected)hex.setAttribute('aria-current','location')
      scene.append(hex)
    }
    const rangeOnAtlas=selectedRange()
    if(rangeOnAtlas&&showMapRings&&overviewRegions[rangeOnAtlas.region]){
      const {point,extent}=overviewProjection(rangeOnAtlas,overviewRegions[rangeOnAtlas.region])
      const rings=make('div','',{className:'hx-map-rings',ariaHidden:'true'})
      mapRing(rings,rangeOnAtlas.range,point,extent)
      const firstMarker=scene.querySelector('.hx-map-region,.hx-map-region-touch')
      scene.insertBefore(rings,firstMarker)
      help.classList.remove('hx-map-desktop-help')
      help.textContent=rangeOnAtlas.caption+' · '+ui(rangeOnAtlas.range.label)
    }
    atlas.append(scene)
    const tools=mapTools(atlas,scene)
    const plus=button('+',()=>viewer.zoom(1.35)), minus=button('−',()=>viewer.zoom(1/1.35))
    plus.setAttribute('aria-label',ui("Acercar mapa global"))
    minus.setAttribute('aria-label',ui("Alejar mapa global"))
    const overviewTop=make('div','',{className:'hx-overview-top'})
    overviewTop.append(mapHeader(ui("Mapa global")),scoreboard())
    const goBack=openedRegion?[button('Volver a '+nice(selected),()=>openRegion(selected))]:[]
    chartCard.append(overviewTop,help,touchTip,row(minus,level,plus,button(ui("Centrar mapa"),()=>viewer.reset()),namesButton,...goBack),
      tools.container,atlas,territoryKey(()=>{draw();if(showTerritory)updateAtlas()}),atlasMessage)
    const credit=make('small',terrainAttribution.text+' · ')
    credit.append(make('a','Fuente',{href:terrainAttribution.source,target:'_blank',rel:'noopener noreferrer'}),
      document.createTextNode(' · '),make('a',terrainAttribution.licenseName,{href:terrainAttribution.license,target:'_blank',rel:'noopener noreferrer'}))
    chartCard.append(credit,mapIconCredit())
    const queueLabelFit=queueLabelLayout(atlas,fitCapitalNames)
    const viewer=mountMapViewport(atlas,scene,{camera:mapCameras.get('overview'),onCamera:cam=>{mapCameras.set('overview',cam);if(compactLabels(atlas))queueLabelFit()},
      pickingPoint:tools.picking,onPosition:tools.mark,
      onScale:scale=>{level.textContent=Math.round(scale*100)+' %';minus.disabled=scale<=1;plus.disabled=scale>=6;queueLabelFit()}})
    draw()
    drawScore?.()
  }
  async function readRegion(region,force=false){
    const dynamicPath='/maps/'+encodeURIComponent(region)+'/dynamic/public'
    const staticPath='/maps/'+encodeURIComponent(region)+'/static'
    const [dynamic,landmarks]=await Promise.allSettled([get(dynamicPath,force),get(staticPath)])
    const d=dynamic.status==='fulfilled'?dynamic.value:cache.get(dynamicPath)?.val
    const l=landmarks.status==='fulfilled'?landmarks.value:cache.get(staticPath)?.val
    const labels=Array.isArray(l?.mapTextItems)?l.mapTextItems:[]
    const towns=labels.filter(t=>t?.mapMarkerType==='Major'&&typeof t.text==='string'&&Number.isFinite(t.x)&&t.x>=0&&t.x<=1&&Number.isFinite(t.y)&&t.y>=0&&t.y<=1)
    return {markers:normalizeMarkers(d,labels),towns,important:namedTownBases(towns,d),zones:territoryZones(towns,d),
      score:regionScore(d),available:Array.isArray(d?.mapItems),fresh:dynamic.status==='fulfilled',at:cache.get(dynamicPath)?.at??null}
  }
  async function loadRegion(force=false){
    if(!selected)return
    const n=++controllerId
    const region=selected
    const oldWar=war?.warNumber
    const next=await readRegion(region,force)
    if(n!==controllerId||!host.isConnected||oldWar!==war?.warNumber)return
    if(next.zones.length||next.score)mapWarData.set(region,next)
    const previous=currentData
    currentData=next
    if(next.available){
      const when=dateLabel(next.at)
      setStatus((war?.warNumber?ui("Guerra ")+war.warNumber+' · ':'')+
        (next.fresh?ui("Última consulta: "):ui("Sin conexión; datos guardados de las "))+when)
    }else setStatus(ui("No se pudo consultar la región. El terreno sigue disponible. Prueba «Actualizar»."))
    if(!overviewOpen){
      const unchanged=previous&&JSON.stringify([previous.markers,previous.towns,previous.important,previous.zones])===JSON.stringify([next.markers,next.towns,next.important,next.zones])
      if(!unchanged&&!redrawRegion?.(next))paint()
    }
  }
  async function updateAtlas(force=false){
    if(atlasLoading||!overviewOpen||!canRefreshWorld(host.isConnected,!document.hidden))return
    const epoch=apiGeneration
    const ids=activeRegions
    let i=0
    const worker=async()=>{
      while(overviewOpen&&canRefreshWorld(host.isConnected,!document.hidden)&&epoch===apiGeneration&&i<ids.length){
        const id=ids[i++]
        const data=await readRegion(id,force)
        if(!host.isConnected||epoch!==apiGeneration)break
        if(data.zones.length||data.score)mapWarData.set(id,data)
        redrawAtlas?.(id)
      }
    }
    atlasLoading=Promise.all(Array.from({length:6},worker))
    try{await atlasLoading}finally{atlasLoading=null;redrawAtlas?.();drawScore?.()}
  }
  async function refresh(force=false,quiet=false){
    if(refreshRunning){refreshResumed=true;return}
    refreshRunning=true
    const revision=++refreshId
    if(!quiet)setStatus(ui("Consultando la War API…"))
    try{
      const [w,m]=await Promise.allSettled([get('/war',force),get('/maps',force)])
      if(!host.isConnected||revision!==refreshId)return
      const maps=m.status==='fulfilled'?m.value:cache.get('/maps')?.val
      const freshWar=w.status==='fulfilled'?w.value:cache.get('/war')?.val
      const newWar=lastWar&&freshWar?.warNumber&&lastWar!==freshWar.warNumber
      const pinsChanged=String(war?.warNumber??state.war)!==String(freshWar?.warNumber??state.war)
      if(newWar){
        apiGeneration++
        for(const key of cache.keys())if(key.startsWith('/maps/'))cache.delete(key)
        for(const key of requests.keys())if(key.startsWith('/maps/'))requests.delete(key)
        mapWarData.clear()
        currentData=null
      }
      war=freshWar
      warFresh=w.status==='fulfilled'
      if(war?.warNumber)lastWar=war.warNumber
      const ids=mapIds(maps)
      if(ids.length){
        activeRegions=ids
        const sets=new Set(Array.from(regions.options).map(o=>o.value).filter(Boolean))
        const choicesChanged=ids.length!==sets.size||ids.some(id=>!sets.has(id))
        if(choicesChanged)setRegions(ids)
        if(choicesChanged||newWar||pinsChanged)paint()
      }else if(!quiet)setStatus(ui("No se pudo consultar la lista de ABLE; el terreno sigue disponible."))
      if(overviewOpen){drawScore?.();await updateAtlas(force)}
      if(overviewOpen){
        const prefix=war?.warNumber?ui("Guerra ")+war.warNumber+' · ':''
        setStatus(prefix+(w.status==='fulfilled'?ui("Datos del juego consultados: ")+dateLabel(cache.get('/war')?.at):ui("No se pudo consultar el mapa del juego. Si hay datos anteriores, se siguen mostrando.")))
      }else await loadRegion(force)
    }finally{
      refreshRunning=false
      if(refreshResumed){
        refreshResumed=false
        if(canRefreshWorld(host.isConnected,!document.hidden))refresh(false,true)
      }
    }
  }
  function setRegions(ids){
    const choices=[...new Set(ids)].sort((a,b)=>nice(a).localeCompare(nice(b)))
    selected=choices.includes(selected)?selected:choices.includes('TerminusHex')?'TerminusHex':choices[0]??''
    if(priorRegion!==selected){coordinates=null;currentData=mapWarData.get(selected)??null}
    priorRegion=selected
    regions.replaceChildren(make('option',ui("Mapa global"),{value:''}),...choices.map(id=>make('option',nice(id),{value:id})))
    regions.value=overviewOpen?'':selected
    regions.disabled=!choices.length
  }

  function openRegion(region){
    overviewOpen=false
    if(selected===region){currentData??=mapWarData.get(region)??null;paint();loadRegion();return}
    selected=region
    regions.value=region
    priorRegion=selected
    activeMapRange=null
    activeRunway=null
    coordinates=null
    currentData=mapWarData.get(region)??null
    paint()
    setStatus(ui('Cargando {region}…',{region:nice(selected)}))
    loadRegion()
  }
  regions.addEventListener('change',()=>{if(regions.value)openRegion(regions.value);else{overviewOpen=true;paint();updateAtlas()}})
  filters.addEventListener('change',()=>{filter=filters.value;paint()})
  setRegions(activeRegions.length?activeRegions:terrainRegions)
  currentData=mapWarData.get(selected)??null
  paint()
  refresh()
  const check=(force=false)=>{if(canRefreshWorld(host.isConnected,!document.hidden))refresh(force,true)}
  const resume=()=>check()
  const timer=setInterval(()=>check(true),refreshInterval)
  document.addEventListener('visibilitychange',resume)
  const onDetach=new MutationObserver(()=>{
    if(host.isConnected)return
    clearInterval(timer)
    document.removeEventListener('visibilitychange',resume)
    onDetach.disconnect()
  })
  onDetach.observe(host.parentElement,{childList:true})
}

export function renderExtras(view,root,state,commit,notice = ()=>{}) {
  const mapMode=view==='map'?root.querySelector('[data-map-mode]')?.dataset.mapMode:undefined
  const host = make('div','',{className:'hx-extras'})
  root.replaceChildren(host)
  const style = make('style',`
    .hx-extras {display:grid;gap:1rem}
    .hx-extras h1,.hx-extras h2,.hx-extras p {margin:0}
    .hx-extras h2 {font-size:1.15rem}
    .hx-extras small {display:block;opacity:.78;line-height:1.5}
    .hx-box {display:grid;gap:.85rem;padding:1rem;border:1px solid var(--border);border-radius:.75rem;background:var(--panel);min-width:0}
    .hx-row {display:flex;align-items:flex-end;flex-wrap:wrap;gap:.75rem}
    .hx-extras form {display:flex;align-items:flex-end;flex-wrap:wrap;gap:.75rem}
    .hx-extras form label {flex:1 1 11rem}
    .hx-extras label {display:grid;gap:.3rem;font-size:.95rem}
    .hx-extras input,.hx-extras select,.hx-extras button {min-height:2.55rem;font:inherit;color:inherit;background:var(--raised);border:1px solid var(--control-border);border-radius:.4rem;padding:.4rem .65rem;max-width:100%}
    .hx-extras button {cursor:pointer}
    .hx-extras button:hover {border-color:var(--accent,#8faa55)}
    .hx-diary-switch {display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.3rem;max-width:29rem;border:1px solid var(--border);border-radius:.7rem;padding:.3rem;background:var(--panel)}
    .hx-diary-partisan {grid-template-columns:repeat(2,minmax(0,1fr));max-width:18rem}
    .hx-diary-partisan[hidden] {display:none!important}
    .hx-diary-switch button {min-height:44px;background:transparent;border-color:transparent;font-weight:650}
    .hx-diary-switch button[aria-pressed=true] {border-color:var(--accent);background:var(--accent-bg)}
    .hx-diary-compose {padding:0}
    .hx-diary-compose:not([open])>form {display:none}
    .hx-diary-compose>form {margin:.2rem 1rem 1rem}
    .hx-diary-opener {display:flex;align-items:center;gap:.55rem;min-height:44px;padding:.55rem .85rem;font-weight:650;list-style:none;cursor:pointer;border-radius:.65rem}
    .hx-diary-opener::-webkit-details-marker {display:none}
    .hx-diary-opener:hover {color:var(--accent)}
    .hx-diary-plus {width:1.55rem;height:1.55rem;display:grid;place-items:center;border:1px solid var(--border);border-radius:.35rem;color:var(--accent);line-height:1;font-size:1.05rem}
    .hx-diary-plus::before {content:'+'}
    .hx-diary-compose[open] .hx-diary-plus::before {content:'−'}
    .hx-diary-summary-row {display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:.45rem 1rem}
    .hx-diary-summary-row strong {color:var(--accent);font-variant-numeric:tabular-nums}
    .hx-diary-cards {display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,8.6rem),1fr));gap:.65rem}
    .hx-diary-card {--diary-card-inset:.6rem;position:relative;display:grid;grid-template-rows:minmax(5rem,1fr) auto;aspect-ratio:1;gap:.22rem;min-width:0;padding:var(--diary-card-inset);border-radius:.65rem;border:1px solid var(--border);background:var(--raised)}
    .hx-diary-card-art {display:grid;place-items:center;min-width:0;min-height:0;position:relative}
    .hx-diary-card-art img {display:block;width:min(100%,5.7rem);height:clamp(4.55rem,9vw,6.15rem);max-height:100%;object-fit:contain;pointer-events:none}
    .hx-diary-card-art img:is([src^="./depot-icons/naval-"],[src^="./vehicle-art/"]) {width:100%;border-radius:.32rem}
    .hx-diary-number {position:absolute;inset-inline-end:0;z-index:1;display:grid;place-items:center;box-sizing:border-box;width:2rem;height:2rem;min-height:2rem;padding:0;border-radius:.35rem;line-height:1}
    .hx-diary-number {inset-block-start:0;background:var(--panel);border:1px solid var(--border);color:var(--text);font-size:.92rem;font-variant-numeric:tabular-nums;overflow-wrap:anywhere;white-space:normal;text-align:center;padding:.12rem}
    .hx-diary-number-wide {width:2.55rem;height:2.55rem;font-size:.73rem}
    .hx-diary-model {font-size:.88rem;line-height:1.28;text-align:center;min-height:2.2em;align-content:center;overflow-wrap:anywhere}
    .hx-extras button.hx-diary-card-remove {position:absolute;inset-inline-start:var(--diary-card-inset);inset-block-start:var(--diary-card-inset);z-index:1;display:grid;align-items:start;justify-items:start;width:1.5rem;height:1.5rem;min-height:1.5rem;padding:0;border:0;background:transparent;color:var(--text);line-height:1}
    .hx-diary-remove-mark {display:grid;place-items:center;width:1rem;height:1rem;background:var(--panel);border:1px solid var(--border);border-radius:.23rem;font-size:.88rem}
    .hx-extras button.hx-diary-card-remove:is(:hover,:focus-visible) .hx-diary-remove-mark {color:#ffd4d4;background:#532d30;border-color:#ffa0a0}
    .hx-diary-remove-dialog {color:var(--text);background:var(--panel);border:1px solid var(--border);width:min(30rem,calc(100vw - 2rem));max-height:calc(100dvh - 2rem);padding:1rem;border-radius:.75rem;overflow:auto}
    .hx-diary-remove-dialog[open] {display:grid;gap:.8rem}
    .hx-diary-remove-dialog [hidden] {display:none!important}
    .hx-diary-remove-dialog .hx-row {justify-content:flex-end}
    .hx-extras .hx-diary-remove-confirm {color:#ffd4d4;background:#532d30;border-color:#ac6767}
    .hx-diary-remove-confirm:disabled {opacity:.48;cursor:default}
    .hx-diary-remove-detail {padding:.6rem .7rem;border-radius:.4rem;background:var(--raised);overflow-wrap:anywhere}
    .hx-diary-remove-dialog small {overflow-wrap:anywhere}
    .hx-diary-remove-error {color:#ffb1b1}
    @media (pointer:coarse) {.hx-extras button.hx-diary-card-remove{min-height:44px;width:44px;height:44px}}
    .hx-diary-cards>p {grid-column:1/-1;color:var(--muted)}
    .hx-extras .hx-diary-vehicle {width:100%;display:grid;gap:.35rem;min-width:0}
    .hx-extras .hx-diary-vehicle [hidden] {display:none!important}
    .hx-extras .hx-diary-alternate {justify-self:start;background:transparent;border-color:transparent;text-decoration:underline;text-underline-offset:.2em}
    .hx-extras button.hx-primary {border-color:var(--accent,#8faa55);font-weight:650}
    .hx-extras a {color:inherit;text-underline-offset:.2em}
    .hx-chip {display:inline-flex;border:1px solid #575e5c;border-radius:1em;padding:.35rem .65rem}
    .hx-event {display:flex;gap:.75rem;align-items:center;justify-content:space-between;border-top:1px solid #444;padding:.65rem 0;overflow-wrap:anywhere}
    .hx-event:first-of-type {margin-top:.75rem}
    .hx-extras .hx-map-layout {display:grid;gap:1rem;align-items:start;grid-template-columns:minmax(0,1.8fr) minmax(0,1fr)}
    .hx-extras .hx-map-atlas-layout {grid-template-columns:minmax(0,1fr)}
    .hx-extras .hx-box[hidden] {display:none}
    .hx-chart button.hx-map-region {width:1.55rem;height:1.55rem;font-size:.7rem;color:#d9e3ce}
    .hx-chart button.hx-map-region[aria-current] {background:var(--accent);color:var(--ink)}
    .hx-chart {position:relative;aspect-ratio:2184/1890;isolation:isolate;border:1px solid #59605d;border-radius:.65rem;overflow:hidden;cursor:grab;touch-action:none;overscroll-behavior:contain;background:#202725;user-select:none}
    .hx-map-town-labels {position:absolute;inset:0;pointer-events:none}
    .hx-map-town-labels span {position:absolute;white-space:nowrap;translate:-50% -150%;scale:var(--pin-scale,1);color:#fff;font-size:.7rem;font-weight:650;text-shadow:0 1px 3px #000,0 1px 4px #000,0 0 3px #000}
    .hx-map-town-labels[hidden],.hx-regional-labels-far span:not([data-important]) {display:none}
    .hx-map-global-labels span {font-size:.76rem;translate:-50% -50%;padding:.13rem .28rem;border-radius:.2rem;background:#111917ec;color:#fff;line-height:1.15;z-index:2}
    .hx-chart .hx-map-global-labels {z-index:2}
    .hx-extras .hx-map-city-toggle[aria-pressed=true] {border-color:var(--accent);background:var(--accent-bg)}
    .hx-extras img[data-icon-faction=warden],.hx-war-structures[data-team=warden] .hx-war-structure-chip img {filter:grayscale(1) brightness(.82) sepia(1) saturate(3.2) hue-rotate(175deg)}
    .hx-extras img[data-icon-faction=colonial],.hx-war-structures[data-team=colonial] .hx-war-structure-chip img {filter:grayscale(1) brightness(.82) sepia(.95) saturate(2.6) hue-rotate(43deg)}
    .hx-chart button.hx-marker[data-map-team="Colonial"] {background:#34492a;color:#c8e9a1;--map-runway-outline:#a5c779}
    .hx-chart button.hx-marker[data-map-team="Warden"] {background:#284663;color:#c0dcff;--map-runway-outline:#a4ccff}
    .hx-extras img[data-icon-faction=unassigned] {filter:grayscale(1) brightness(.93)}
    .hx-chart.hx-map-dragging {cursor:grabbing}
    .hx-map-scene,.hx-map-positions {position:absolute;inset:0}
    .hx-map-scene {transform-origin:0 0;background-image:linear-gradient(to right,#ffffff12 1px,transparent 1px),linear-gradient(to bottom,#ffffff12 1px,transparent 1px);background-size:10% 10%}
    .hx-map-terrain {position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
    .hx-map-territory {position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none}
    .hx-map-territory polygon {stroke-width:1.55;stroke-linejoin:round}
    .hx-map-territory polygon[data-team="colonial"] {fill:#477721;stroke:#395a22}
    .hx-map-territory polygon[data-team="warden"] {fill:#1e54b4;stroke:#315789}
    .hx-map-territory polygon[data-team="neutral"] {fill:#fff9;stroke:#f6f2e3}
    .hx-map-territory polygon[data-team="unknown"] {fill:#34394544;stroke:#697183;stroke-dasharray:3 2}

    .hx-map-territory polygon:is([data-team="colonial"],[data-team="warden"]) {fill-opacity:var(--hx-faction-opacity,.47);stroke-opacity:var(--hx-faction-outline,1)}
    .hx-map-header {display:flex;justify-content:space-between;align-items:center;gap:.45rem 1rem;flex-wrap:wrap}
    .hx-map-header .hx-row {align-items:center}
    .hx-extras label.hx-map-opacity {width:min(100%,13rem);gap:0;font-size:.85rem}
    .hx-map-opacity .hx-row {justify-content:space-between;gap:.35rem}
    .hx-map-opacity strong {font-variant-numeric:tabular-nums}
    .hx-extras .hx-map-opacity input {padding:0;width:100%;margin:0;min-height:1.75rem;background:transparent;border:0;cursor:pointer;accent-color:var(--accent)}
    .hx-overview-top {display:grid;grid-template-columns:minmax(7rem,1fr) minmax(13rem,1.4fr) minmax(9rem,1fr);grid-template-areas:'heading vp opacity' 'heading target opacity' 'sides sides sides' 'note note note';align-items:center;gap:.28rem .7rem}
    .hx-overview-top .hx-map-header,.hx-war-board {display:contents}
    .hx-overview-top .hx-map-header>.hx-row {grid-area:heading}
    .hx-overview-top .hx-map-opacity {grid-area:opacity;justify-self:end}
    .hx-war-vp {grid-area:vp}
    .hx-war-target {grid-area:target}
    .hx-war-sides {grid-area:sides}
    .hx-war-note {grid-area:note}
    @media(max-width:850px){.hx-overview-top {grid-template-columns:minmax(0,1fr) minmax(0,1.35fr);grid-template-areas:'heading opacity' 'vp vp' 'target target' 'sides sides' 'note note'}}
    .hx-war-vp,.hx-war-sides {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.5rem}
    .hx-war-side {display:flex;align-items:center;justify-content:flex-end;gap:.45rem}
    .hx-war-side[data-team="warden"] {flex-direction:row-reverse}
    .hx-war-board [data-team="colonial"] {color:#b6dc87}
    .hx-war-board [data-team="warden"] {color:#afccff}
    .hx-war-side img {flex:none}
    .hx-war-team-name {font-size:.87rem}
    .hx-war-points {font-size:clamp(1.3rem,3vw,1.8rem);min-width:2ch;text-align:center;line-height:1;font-variant-numeric:tabular-nums}
    .hx-extras .hx-war-target {text-align:center}
    .hx-war-structures {display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:.22rem .6rem;padding:.38rem .2rem;border-top:1px solid currentColor;font-size:.82rem;text-align:center}
    .hx-war-structure-chips,.hx-war-structure-chip {display:inline-flex;align-items:center;justify-content:center;gap:.17rem .35rem;flex-wrap:wrap}
    .hx-war-structure-chip {gap:.18rem}
    .hx-war-structure-chip img {object-fit:contain}
    .hx-extras .hx-war-note {font-size:.79rem}
    @media(max-width:425px){.hx-war-side {gap:.22rem}.hx-war-side img{width:24px;height:24px}.hx-war-team-name{font-size:.76rem}}
    .hx-map-town-labels,.hx-map-rings,.hx-map-runways,.hx-map-positions,.hx-map-atlas .hx-map-region {z-index:1}
    .hx-territory-legend {display:flex;flex-wrap:wrap;gap:.45rem .8rem;font-size:.81rem}
    .hx-territory-legend span {display:inline-flex;align-items:center;gap:.24rem}
    .hx-territory-legend span::before {content:'';display:inline-block;width:.8rem;height:.8rem;border:1px solid #fff4;border-radius:.2rem;background:#76808c}
    .hx-territory-legend span[data-team="colonial"]::before {background:#809f49}
    .hx-territory-legend span[data-team="warden"]::before {background:#527dc0}
    .hx-territory-legend span[data-team="neutral"]::before {background:white}
    .hx-extras label.hx-territory-option {display:inline-flex;align-items:center;gap:.42rem}
    .hx-extras .hx-territory-option input {min-height:0;width:1rem;height:1rem;accent-color:var(--accent)}
    .hx-map-runways {position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:hidden}
    .hx-runway-edge {stroke:#ffbf59;stroke-width:11;stroke-linecap:round}
    .hx-runway-bed {stroke:#3d3933;stroke-width:7;stroke-linecap:round}
    .hx-runway-axis {stroke:#fff1b7;stroke-width:1.55;stroke-dasharray:6 4}
    .hx-runway-cone {fill:#81e7ff42;stroke:#81e7ff;stroke-width:2;stroke-linejoin:round}
    .hx-runway-guide {stroke:#d6f8ff;stroke-width:1.7;stroke-dasharray:5 4}
    .hx-runway-tip {fill:#d6f8ff}
    .hx-chart button.hx-marker.hx-runway-marker {width:2.25rem;height:2.25rem;z-index:1}
    .hx-chart button.hx-marker.hx-runway-marker:is([data-map-team=Colonial],[data-map-team=Warden]) {box-shadow:0 0 0 1px var(--map-runway-outline),0 1px 5px #000b}
    .hx-chart button.hx-marker.hx-runway-marker img {width:1.6rem;height:1.6rem}
    .hx-runway-details {border:1px solid #6398a3;border-radius:.5rem;padding:.65rem;display:grid;gap:.45rem}
    .hx-runway-details[hidden] {display:none}
    .hx-runway-details button {justify-self:start}
    .hx-map-range-details {border:1px solid #714740;border-radius:.5rem;padding:.65rem;display:grid;gap:.45rem}
    .hx-map-range-details[hidden],.hx-extras label[hidden] {display:none}
    .hx-map-rings {position:absolute;inset:0;pointer-events:none}
    .hx-map-ring {position:absolute;translate:-50% -50%;border:2px solid #f65e5e;border-radius:50%;background:#fd5c5120;box-shadow:0 0 2px #402020}
    .hx-map-ring[data-inner],.hx-map-ring[data-mode="targeted"],.hx-map-ring[data-mode="manual"] {border-style:dashed;background:transparent}
    .hx-chart button.hx-pin[data-pin-type="own"] {color:var(--accent)}
    .hx-chart button.hx-pin[data-pin-type="enemy"] {color:#ff9797}
    .hx-chart button.hx-pin[data-pin-type="scout"] {color:#a7e4ff}
    .hx-chart button.hx-pin[data-pin-type="partisan"] {color:#ffbf7e}
    .hx-chart button.hx-pin[data-pin-type="logistics"] {color:#f5e387}
    .hx-map-draft {position:absolute;translate:-50% -50%;scale:var(--pin-scale,1);color:#fff;font-size:1.7rem;text-shadow:0 0 4px #000;pointer-events:none}
    .hx-map-zoom {align-self:center;min-width:3.3rem;text-align:center;font-variant-numeric:tabular-nums}
    .hx-map-type-controls {max-height:13rem;overflow:auto;min-width:0;margin:0;padding:.5rem;border:1px solid #484e4c;border-radius:.5rem;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,10rem),1fr));gap:.15rem .5rem}
    .hx-extras label.hx-map-type {min-height:2rem;display:flex;align-items:center;gap:.45rem;cursor:pointer;font-size:.86rem}
    .hx-extras .hx-map-type input {min-height:0;width:1rem;height:1rem;accent-color:var(--accent)}
    .hx-location-list button.hx-map-point {display:grid;gap:.2rem;width:100%;text-align:left;background:transparent;border-color:transparent;padding:.38rem}
    .hx-location-list button.hx-map-point:is(:hover,:focus-visible) {border-color:var(--accent)}
    .hx-chart .hx-marker img {display:block;width:1.25rem;height:1.25rem;object-fit:contain;pointer-events:none}
    .hx-chart .hx-marker img[data-map-art=original] {width:1.57rem;height:1.57rem;object-fit:contain}
    .hx-chart .hx-marker.hx-runway-marker img[data-map-art=original] {width:1.85rem;height:1.85rem}

    .hx-chart button.hx-marker {position:absolute;translate:-50% -50%;scale:var(--pin-scale,1);width:1.85rem;height:1.85rem;min-height:0;padding:0;display:grid;place-items:center;line-height:1;border:1px solid currentColor;box-shadow:0 1px 5px #000b;border-radius:50%;font-weight:700}
    .hx-chart button.hx-marker[data-map-team=unassigned] {border:1px solid transparent;color:#eea258;background:transparent url('./map-unassigned.svg') center/100% 100% no-repeat;box-shadow:none}
    .hx-chart button.hx-marker[data-map-team=unassigned]:is(:focus-visible,:hover) {outline:2px solid #eea258;outline-offset:1px}
    .hx-chart button.hx-marker:hover,.hx-chart button.hx-marker:focus-visible {z-index:2;outline:2px solid currentColor}
    .hx-chart button.hx-resource {color:#ffd17a}
    .hx-chart button.hx-building {color:#9edff2}
    .hx-chart button.hx-pin {color:#e2afec}
    .hx-location-list {max-height:24rem;overflow:auto;list-style:none;padding:0;margin:0}
    .hx-location-list li {border-bottom:1px solid #484e4c;padding:.45rem 0}
    .hx-extras .hx-map-touch-help,.hx-extras .hx-map-region-touch {display:none}
    @media (hover:none) and (pointer:coarse){
      .hx-extras .hx-map-desktop-help,.hx-extras .hx-map-atlas button.hx-map-region {display:none}
      .hx-extras .hx-map-touch-help {display:block}
      .hx-map-atlas .hx-map-territory polygon {stroke-width:.7}
      .hx-map-regional .hx-map-territory polygon {stroke-width:1}
      .hx-map-global-labels span {font-size:.68rem}
      .hx-map-regional .hx-map-town-labels span {padding:0 .2rem;border-radius:.2rem;background:#111917e6}

      .hx-extras .hx-map-atlas button.hx-map-region-touch {display:block;position:absolute;z-index:3;min-height:0;padding:0;border:0;border-radius:0;background:transparent;clip-path:polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%);touch-action:none;-webkit-tap-highlight-color:transparent}
      .hx-extras .hx-map-atlas button.hx-map-region-touch:focus-visible {background:#fff5}
      .hx-extras .hx-map-regional button.hx-marker {width:var(--hx-touch-marker-size,15px);height:var(--hx-touch-marker-size,15px);font-size:clamp(.65rem,2vw,.9rem)}
      .hx-extras .hx-map-regional button.hx-marker.hx-runway-marker {width:calc(var(--hx-touch-marker-size,15px) + 3px);height:calc(var(--hx-touch-marker-size,15px) + 3px)}
      .hx-extras .hx-map-regional button.hx-marker img {width:88%;height:88%}
    }
    @media (max-width:760px) {.hx-extras .hx-map-layout {grid-template-columns:1fr}}
  `)
  host.append(style)
  if (view === 'diary') diary(host,state,commit,notice)
  else if (view === 'map') mapView(host,state,commit,notice,mapMode)
}
