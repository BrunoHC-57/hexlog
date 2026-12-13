import {ui,formatUI} from './i18n.mjs?v=0.1.83';
import {depotMapIconId,siteMapIconId} from './site-icon-art.mjs?v=0.1.87'
import {mapIconPath} from './map-icon-art.mjs?v=0.1.56'
import {depotIconFor,depotIconSource} from './depot-icons.mjs?v=0.3.0'
import {materials,products} from './catalog.mjs'
import {catalogPickerLabel,depotCatalogue,materialPickerName} from './picker-presentation.mjs?v=0.1.78'
import {mountVehiclePicker} from './vehicle-picker.mjs?v=0.1.87'
import {loadDepotLocations,depotLocationGroups} from './depot-locations.mjs'
import {depotCatalogueFor,depotStorageFormats} from './depot-catalog.mjs?v=0.1.78'
import {wikiDepositEntries,wikiEntityMetadata} from './wiki-entity-labels.mjs'

const CODE_KEY='hexlog.depot.codes.v1'
const MAX=1000000000
const clean=(value,max=160)=>typeof value==='string'?value.normalize('NFKC').trim().replace(/\s+/gu,' ').slice(0,max):''
const key=value=>clean(value).toLocaleLowerCase('es')
const fold=value=>key(value).normalize('NFD').replace(/[\p{Diacritic}\p{Punctuation}\p{Symbol}\s]/gu,'')
const itemKey=value=>fold(value)||key(value)
const id=()=>globalThis.crypto?.randomUUID?.()??'depot-'+Date.now()+'-'+Math.random().toString(36).slice(2)
export const depotCategories=['Small Arms','Heavy Arms','Heavy Ammunition','Utility','Medical','Resource','Uniforms','Vehicles','Shippable Structures','Otros']
const autoCategories=new Map(), autoAliases=new Map(), names=depotCatalogue(materials,products)
const categoryForEntity=e=>e?.kind==='vehicle'?'Vehicles':e?.kind==='structure'?'Shippable Structures':null
const nicknameIndex=new Map()
for(const e of wikiDepositEntries){
 const c=categoryForEntity(e)??(/^(Material|Large Material|Resource)$/.test(e.type)?'Resource':null)
 if(c)for(const text of [e.name,e.displayName,...e.aliases])if(text)autoCategories.set(fold(text),c)
 const nick=e.name.match(/“([^”]+)”/)?.[1]
 if(nick){
  const k=fold(nick)
  nicknameIndex.set(k,nicknameIndex.has(k)&&nicknameIndex.get(k)!==e.name?null:e.name)
 }
}
for(const [k,v] of nicknameIndex)if(v)autoAliases.set(k,v)
for(const [k,p] of Object.entries(products)){
 const label=catalogPickerLabel(k,p),meta=wikiEntityMetadata(k,p)
 const c=categoryForEntity(meta)??p.factoryCategory??(p.calcGroup==='ammunition'?'Heavy Ammunition':null)
 if(c)for(const text of [label.canonical,p.name,...(meta?.aliases||[])])if(text)autoCategories.set(fold(text),c==='Resources'?'Resource':c)
 if(label.canonical&&p.name)autoAliases.set(fold(p.name),label.canonical)
}
for(const [k,m] of Object.entries(materials)){
 autoCategories.set(fold(m.name),'Resource')
 autoCategories.set(fold(materialPickerName(k,m).split(' · ').at(-1)),'Resource')
}
for(const n of names){
 if(n.alias&&fold(n.alias)&&!autoAliases.has(fold(n.alias)))autoAliases.set(fold(n.alias),n.name)
}
const namesByKey=new Map(names.map(n=>[fold(n.name),n.name]))
const commonAliases={bmats:'Basic Materials',rmats:'Refined Materials',emats:'Explosive Powder',hemats:'Heavy Explosive Powder'}
for(const [k,name] of Object.entries(commonAliases)){autoAliases.set(k,name);autoCategories.set(fold(name),'Resource')}
for(const [k,m] of Object.entries(materials)){
 const shown=materialPickerName(k,m).split(' · ').at(-1)
 if(namesByKey.has(fold(shown)))autoAliases.set(fold(m.name),namesByKey.get(fold(shown)))
}
function canonical(text){
 const f=fold(text)
 return namesByKey.get(f)||autoAliases.get(f)||clean(text)
}
export function depotCategory(item){
 const cat=autoCategories.get(fold(item))??autoCategories.get(fold(canonical(item)))
 return depotCategories.includes(cat)?cat:'Otros'
}
const expanded=new Set(), adding=new Set()
let filterText='',filterScope=''

export function normalizePile(row){
 if(!row||!['colonial','warden'].includes(row.faction)||!/^\d{1,6}$/.test(String(row.war??'')))return null
 const {faction,visibility}=row
 if(!['public','private'].includes(visibility))return null
 const location=clean(row.location),stockpile=clean(row.stockpile)||(visibility==='public'?'Público':'')
 if(!location||!stockpile)return null
 const depotType=['storage','seaport','aircraft'].includes(row.depotType)?row.depotType:undefined
 return {war:String(row.war),faction,location,stockpile,visibility,...(depotType?{depotType}:{})}
}
export function normalizeDepot(row){
 const pile=normalizePile(row)
 if(!pile||!['crate','unit'].includes(row.unit))return null
 const {quantity,unit}=row,item=clean(row.item)
 if(!item||!Number.isSafeInteger(quantity)||quantity<1||quantity>MAX)return null
 return {id:clean(row.id,150)||id(),...pile,item,quantity,unit,...(depotCategories.includes(row.category)?{category:row.category}:{})}
}
const slotKey=e=>JSON.stringify([e.faction,e.war,key(e.location),e.visibility,key(e.stockpile)])
export const depotScope=(x,state)=>x.war===String(state.war)&&x.faction===state.faction
export function matchesDepot(current,other){
 return slotKey(current)===slotKey(other)&&itemKey(canonical(current.item))===itemKey(canonical(other.item))&&current.unit===other.unit
}
export function collectDepots(records,state,search='',piles=state.depotPiles){
 const query=fold(search),tokens=String(search).trim().split(/\s+/).map(fold).filter(Boolean),loc=new Map()
 const add=p=>{
  const locKey=key(p.location)
  if(!loc.has(locKey))loc.set(locKey,{name:p.location,key:locKey,stockpiles:new Map()})
  const container=loc.get(locKey).stockpiles,token=slotKey(p)
  if(!container.has(token))container.set(token,{...p,name:p.stockpile,key:token,entries:[]})
  return container.get(token)
 }
 const metadata=new Map()
 for(const raw of Array.isArray(piles)?piles:[]){
  const p=normalizePile(raw)
  if(!p||!depotScope(p,state))continue
  if(!metadata.has(slotKey(p)))metadata.set(slotKey(p),p)
  if(!query||[p.location,p.stockpile].some(v=>fold(v).includes(query)))add(p)
 }
 for(const raw of Array.isArray(records)?records:[]) {
  if(typeof raw?.id!=='string'||!raw.id)continue
  const e=normalizeDepot(raw)
  if(!e||!depotScope(e,state))continue
  const p=metadata.get(slotKey(e))||normalizePile(e)
  if(query && !depotMatchesQuery(p,e,query,tokens))continue
  add(p).entries.push(e)
 }
 return [...loc.values()].sort((a,b)=>a.name.localeCompare(b.name,'es')).map(v=>({...v,
  stockpiles:[...v.stockpiles.values()].sort((a,b)=>a.visibility.localeCompare(b.visibility)||a.name.localeCompare(b.name,'es'))
 }))
}
function ensurePile(state,p){
 const piles=state.depotPiles??=[]
 if(!piles.some(x=>slotKey(x)===slotKey(p))){
  if(piles.length>=10000)throw Error(ui("Has alcanzado el límite de depósitos."))
  piles.push(normalizePile(p))
 }
}
export function createDepotPile(state,value){
 const p=normalizePile(value)
 if(!p)throw Error(ui("Escribe la ciudad y, si es privada, el nombre de la reserva."))
 if(!depotScope(p,state))throw Error(ui("Ha cambiado la guerra o la facción. Vuelve a abrir Depósitos."))
 if((state.depotPiles??[]).some(x=>slotKey(x)===slotKey(p))||(state.depots??[]).some(x=>slotKey(x)===slotKey(p)))
  throw Error(ui("Ya tienes ese depósito guardado."))
 ensurePile(state,p);return p
}
function exists(state,p){
 const token=slotKey(p)
 return (state.depotPiles??[]).some(x=>slotKey(x)===token)||(state.depots??[]).some(x=>slotKey(x)===token)
}
export function addDepotItem(state,p,values){
 if(!depotScope(p,state)||!exists(state,p))throw Error(ui("Este depósito ya no está disponible."))
 const row=normalizeDepot({...p,id:values.id,item:canonical(values.item),quantity:values.quantity,unit:values.unit,category:values.category})
 if(!row)throw Error(ui("Introduce un artículo y una cantidad entera mayor que cero."))
 const rows=state.depots??=[],target=rows.find(x=>matchesDepot(x,row))
 if(target){
  if(target.quantity+row.quantity>MAX)throw Error(ui("La cantidad total supera el límite."))
  target.quantity+=row.quantity
  if(row.category)target.category=row.category
 }else{
  if(rows.length>=10000)throw Error(ui("Has alcanzado el límite de entradas."))
  rows.push(row)
 }
 ensurePile(state,p)
 return target??row
}
export function withdrawDepotItem(state,p,entryId,quantity){
 if(!Number.isSafeInteger(quantity)||quantity<1)throw Error(ui("Introduce una cantidad entera mayor que cero."))
 const row=(state.depots??[]).find(x=>x.id===entryId&&slotKey(x)===slotKey(p))
 if(!depotScope(p,state)||!row)throw Error(ui("Esta entrada ya no está disponible."))
 if(quantity>row.quantity)throw Error(ui("No puedes retirar más de lo que hay anotado."))
 ensurePile(state,p)
 row.quantity-=quantity
 if(!row.quantity)state.depots=state.depots.filter(x=>x!==row)
 return row.quantity
}
export function deleteDepotPile(state,p,expectedRows){
 if(!depotScope(p,state)||!exists(state,p))throw Error(ui("Este depósito ya no está disponible."))
 const token=slotKey(p), rows=state.depots??[]
 if(JSON.stringify(rows.filter(x=>slotKey(x)===token))!==expectedRows)throw Error(ui("El contenido ha cambiado. Revisa el depósito antes de eliminarlo."))
 state.depotPiles=(state.depotPiles??[]).filter(x=>slotKey(x)!==token)
 state.depots=rows.filter(x=>slotKey(x)!==token)
}
function readCodes(codeKey=CODE_KEY){
 try{
  const v=JSON.parse(localStorage.getItem(codeKey)??'[]')
  return new Map(Array.isArray(v)?v.filter(x=>Array.isArray(x)&&x.length===2&&x.every(y=>typeof y==='string')):[])
 }catch{return new Map()}
}
function writeCode(token,value,codeKey=CODE_KEY){
 const codes=readCodes(codeKey)
 if(value)codes.set(token,value)
 else codes.delete(token)
 localStorage.setItem(codeKey,JSON.stringify([...codes]))
}
const elem=(tag,text='',className='')=>{
 const n=document.createElement(tag);n.textContent=text;if(className)n.className=className;return n
}
const btn=(text,handler,klass='subtle')=>{
 const n=elem('button',text,klass);n.type='button';n.addEventListener('click',handler);return n
}
function input(attrs={}){return Object.assign(elem('input'),attrs)}
function select(items,value){
 const n=elem('select');for(const [v,t] of items)n.append(Object.assign(elem('option',t),{value:v}))
 n.value=value;return n
}
function field(name,n){
 const w=elem('label','','field');w.append(elem('span',name),n);return w
}
function datalist(token,values){
 const n=elem('datalist');n.id=token
 for(const val of values)n.append(Object.assign(elem('option'),{value:val}))
 return n
}
const amountLabel=e=>formatUI(e.quantity)+' '+ui(e.unit==='crate'?(e.quantity===1?'caja':'cajas'):(e.quantity===1?'unidad':'unidades'))
const qualifier=e=>e.visibility==='private'?ui("Reserva privada"):ui("Público")
const siteLabels={storage:'Storage Depot',seaport:'Seaport',aircraft:'Aircraft Depot'}
const locationType=p=>p.depotType||(/seaport|puerto mar[ií]timo/i.test(p.location)?'seaport':/aircraft depot|depósito a[eé]reo/i.test(p.location)?'aircraft':'storage')
const stockCatalogues=new Map()
function storageCatalogue(p){
 const type=locationType(p)
 if(!stockCatalogues.has(type)){
  const rows=depotCatalogueFor(type,depotCategory)
  stockCatalogues.set(type,{rows,categories:new Map(rows.map(x=>[itemKey(x.name),x.category]))})
 }
 return stockCatalogues.get(type)
}
function storageCategory(name,p){
 return storageCatalogue(p).categories.get(itemKey(canonical(name)))??depotCategory(name)
}
function allowedFormats(name,p){
 const formats=depotStorageFormats(name,locationType(p))
 return p.visibility==='private'&&storageCategory(name,p)==='Shippable Structures'?formats.filter(x=>x==='crate'):formats
}
function formatName(unit){return unit==='crate'?ui("Cajas"):ui("Unidades")}
function vehicleCrateTitle(title){return ui('Caja de {item}',{item:title})}
function stockpileItemTitle(p,entry){
 return entry.unit==='crate'&&storageCategory(entry.item,p)==='Vehicles'?vehicleCrateTitle(entry.item):entry.item
}
function depotMatchesQuery(p,e,query,tokens){
 const name=canonical(e.item)
 const text=[p.location,p.stockpile,e.item,name,stockpileItemTitle(p,e),formatName(e.unit)]
 if(e.unit==='crate')text.push('caja '+name,'caja de '+name)
 return text.some(v=>fold(v).includes(query))||
   tokens.every(token=>fold(text.join(' ')).includes(token))
}
export function stockpileItemOptions(p){
 return storageCatalogue(p).rows.flatMap(row=>{
  const formats=p.visibility==='private'&&row.category==='Shippable Structures'?
   row.formats.filter(unit=>unit==='crate'):[...row.formats]
  if(!formats.length)return []
  if(row.category!=='Vehicles')return [{...row,key:row.name,formats}]
  return formats.map(unit=>({...row,formats:[unit],fixedFormat:unit,key:JSON.stringify([row.name,unit]),
   title:unit==='crate'?vehicleCrateTitle(row.title):row.title,
   role:[row.role,unit==='crate'?ui("Caja de vehículos"):ui("Vehículo suelto")].filter(Boolean).join(' ')}))
 })
}
function depositVerified(state,p,values){
 const latest=(state.depotPiles??[]).find(x=>slotKey(x)===slotKey(p))??p
 if(!allowedFormats(values.item,latest).includes(values.unit))throw Error(ui("Ese artículo no admite este formato en esta instalación."))
 return addDepotItem(state,latest,{...values,category:storageCategory(values.item,latest)})
}
export function setDepotItemQuantity(state,p,entryId,quantity,{expected,confirmed=false}={}){
 if(!Number.isSafeInteger(quantity)||quantity<0||quantity>MAX)throw Error(ui("Introduce una cantidad entera entre 0 y 1.000.000.000."))
 if(!depotScope(p,state))throw Error(ui("Este depósito ya no está disponible."))
 const entry=(state.depots??[]).find(x=>x.id===entryId&&slotKey(x)===slotKey(p))
 if(!entry)throw Error(ui("Esta entrada ya no está disponible."))
 if(expected!==undefined&&entry.quantity!==expected)throw Error(ui("La cantidad cambió en otra pestaña. Abre otra vez la ficha antes de guardar."))
 if(quantity===0){
  if(!confirmed)throw Error(ui("Confirma que quieres eliminar esta entrada."))
  return withdrawDepotItem(state,p,entryId,entry.quantity)
 }
 const latest=(state.depotPiles??[]).find(x=>slotKey(x)===slotKey(p))??p
 if(quantity>entry.quantity&&!allowedFormats(entry.item,latest).includes(entry.unit))throw Error(ui("Esta anotación antigua no puede ampliarse en este formato."))
 ensurePile(state,p)
 entry.quantity=quantity
 return quantity
}
export function adjustDepotDraft(value,starting,delta,limit=MAX){
 return Math.max(0,Math.min(limit,(Number.isSafeInteger(value)?value:starting)+delta))
}
const countLabel=(n,a,b)=>formatUI(n)+' '+(n===1?a:b)
function submit(text){
 return Object.assign(elem('button',text,'primary'),{type:'submit'})
}
function codeInput(placeholder){
 return input({type:'password',maxLength:30,autocomplete:'off',spellcheck:false,placeholder})
}
function codeBox(p,notice,codeKey){
 const box=elem('div','','depot-code')
 const text=elem('code','••••••','depot-mask');text.hidden=true
 const form=elem('form','','depot-form');form.hidden=true
 const code=codeInput(ui("Código del juego"))
 const show=btn(ui("Ver código"),()=>{
  const stored=readCodes(codeKey).get(p.key)
  if(!stored){notice(ui("No hay código guardado para esta reserva."));return}
  if(!text.hidden){mask();return}
  text.textContent=stored;text.hidden=false;show.textContent=ui("Ocultar código")
 })
 const change=btn(readCodes(codeKey).has(p.key)?ui("Cambiar código"):ui("Guardar código"),()=>{
  mask();form.hidden=!form.hidden;code.value='';if(!form.hidden)code.focus()
 })
 const remove=btn(ui("Borrar código"),()=>{
  if(!readCodes(codeKey).has(p.key)){notice(ui("No hay código guardado."));return}
  if(!globalThis.confirm(ui("¿Borrar solo el código privado de este navegador?")))return
  try{writeCode(p.key,'',codeKey);reset();notice(ui("Código borrado."))}catch{notice(ui("No se pudo borrar el código."))}
 })
 function mask(){text.hidden=true;text.textContent='••••••';show.textContent=ui("Ver código")}
 function reset(){code.value='';form.hidden=true;mask();update()}
 function update(){const has=readCodes(codeKey).has(p.key);change.textContent=has?ui("Cambiar código"):ui("Guardar código");show.hidden=!has;remove.hidden=!has}
 form.addEventListener('submit',e=>{
  e.preventDefault()
  const v=code.value.trim()
  if(!v){notice(ui("Introduce el código de la reserva."));return}
  try{writeCode(p.key,v,codeKey);reset();notice(ui("Código guardado solo en este navegador."))}catch{notice(ui("No se pudo guardar el código."))}
 })
 const actions=elem('div','','depot-actions')
 actions.append(show,change,remove)
 const save=elem('div','','depot-actions')
 save.append(submit(ui("Guardar código local")),btn(ui("Cancelar"),reset))
 form.append(field(ui("Código local"),code),save)
 box.append(actions,text,form);update()
 return {box,mask}
}

export function renderDepots(root,state,commit,notice=()=>{},workspace="guest"){
 const codeKey=workspace==='guest'?CODE_KEY:CODE_KEY+'.account.'+workspace;
 const scope=workspace+':'+state.faction+':'+String(state.war)
 if(scope!==filterScope){if(filterScope.split(':')[0]!==workspace)expanded.clear();filterScope=scope;filterText='';adding.clear()}
 const host=elem('div','','depot-wrap')
 root.replaceChildren(host)
 const heading=elem('header','','page-head')
 const title=elem('div')
 title.append(elem('span',ui("Logística manual"),'kicker'),elem('h1',ui("Depósitos")),elem('p',ui("Anota tus reservas (stockpiles) de esta guerra y facción. HEXLOG sincroniza lo que anotes, no el inventario del juego. Los códigos privados solo se guardan en este navegador."),'muted'))
 heading.append(title,elem('span',ui("Guerra ")+state.war+' · '+(state.faction==='warden'?'Warden':'Colonial'),'badge'))
 const editor=elem('section','','panel depot-editor');editor.hidden=true
 const toolbar=elem('div','','depot-toolbar')
 const create=btn(ui("Nuevo depósito"),()=>{editor.hidden=!editor.hidden;if(!editor.hidden){focusLocations();populateLocations()}},'primary')
 const search=input({type:'search',placeholder:ui("Buscar ciudad, depósito o artículo"),value:filterText,maxLength:160,className:'depot-filter'})
 search.setAttribute('aria-label',ui("Buscar depósitos"))
 toolbar.append(create,search)
 const listing=elem('div','','depot-records')
 host.append(heading,toolbar,editor,listing)
 const locationsHost=elem('div','','depot-location-picker')
 const locationLabel=elem('span',ui("Instalación de tu facción"),'depot-location-label')
 const manualName=input({placeholder:'Ej.: Sableport',maxLength:100})
 const manualType=select(Object.entries(siteLabels),'storage')
 const manualNameField=field(ui("Ciudad o ubicación"),manualName),manualTypeField=field(ui("Tipo de instalación"),manualType)
 const locationField=elem('div','','depot-location-field')
 locationField.append(locationLabel,locationsHost)
 const locationStatus=elem('small','','muted')
 locationStatus.setAttribute('role','status')
 let known=[],showAll=false,manual=false,loading=false,loaded=false,picker=null
 const otherLocations=btn(ui("No está en la lista"),()=>{
  showAll=!showAll;manual=false;syncLocations();mountLocations();focusLocations()
 })
 const manualButton=btn(ui("Introducir ubicación manualmente"),()=>{
  manual=!manual;syncLocations();if(manual)manualName.focus();else focusLocations()
 })
 function focusLocations(){locationsHost.querySelector('button')?.focus()}
 function syncLocations(){
  locationField.hidden=manual
  manualNameField.hidden=manualTypeField.hidden=!manual
  manualName.required=manual;manualType.required=manual
  locationLabel.textContent=showAll?ui("Todas las instalaciones conocidas"):ui("Instalación de tu facción")
  otherLocations.textContent=showAll?ui("Volver a mi facción"):ui("No está en la lista")
  manualButton.hidden=!showAll
  manualButton.textContent=manual?ui("Volver a todas las instalaciones"):ui("Introducir ubicación manualmente")
 }
 function mountLocations(){
  const previous=picker?.value
  const groups=depotLocationGroups(known,state.faction,showAll).map(g=>({...g,
   entries:g.entries.map(entry=>({...entry,mapIconId:siteMapIconId(g.label)}))
  }))
  picker=mountVehiclePicker(locationsHost,groups,{
   defaultKey:previous,foldGroups:true,closeOnPick:true,closeOnBlur:false,requireSelection:true,
   emptyLabel:ui('Elegir instalación'),noOptionsLabel:loading?ui('Consultando instalaciones…'):ui("No hay instalaciones disponibles"),
   searchLabel:ui('Buscar instalación, ciudad o región')
  })
 }
 async function populateLocations(){
  if(loading||loaded)return
  loading=true;mountLocations();locationStatus.textContent=ui("Consultando las instalaciones de la guerra activa…")
  try{
   const data=await loadDepotLocations(),sort=(a,b)=>a.location.localeCompare(b.location,'es')||String(a.region).localeCompare(String(b.region),'es')
   known=data.locations.filter(x=>Object.hasOwn(siteLabels,x.type)).sort(sort)
   const info=data.war?ui('Mapa de ABLE · Guerra {n}',{n:data.war})+'.':ui("Mapa de ABLE.")
   locationStatus.textContent=info+(!known.length?ui(" No pude leer las instalaciones; puedes indicar una manualmente."):data.partial?ui(" La lista puede estar incompleta."):'')+(data.war&&String(data.war)!==String(state.war)?ui(" Es el mapa actual, no un mapa histórico."):'')
   loaded=true
  }catch{locationStatus.textContent=ui("No pude consultar el mapa. Puedes indicar la ciudad y el tipo de instalación manualmente.")}
  finally{loading=false;mountLocations()}
 }
 syncLocations();mountLocations()
 const visibility=select([['private',ui("Reserva privada")],['public',ui("Público")]],'private')
 const pileName=input({placeholder:'Ej.: Blindados',maxLength:160,required:true})
 const secret=codeInput(ui("Opcional"))
 const secretField=field(ui("Código privado del juego"),secret)
 const sync=()=>{
  const isPrivate=visibility.value==='private'
  pileName.required=isPrivate;pileName.placeholder=isPrivate?ui('Ej.: Blindados'):ui("Público (si lo dejas vacío)")
  secretField.hidden=!isPrivate;if(!isPrivate)secret.value=''
 }
 visibility.addEventListener('change',sync);sync()
 const newForm=elem('form','','depot-form'), newFields=elem('div','','fields'), newActions=elem('div','','depot-actions')
 const createSubmit=submit(ui("Crear depósito"))
 const locationControls=elem('div','','depot-location-controls')
 locationControls.append(locationField,manualNameField,manualTypeField,locationStatus,otherLocations,manualButton)
 newFields.append(field(ui("Acceso a la reserva"),visibility),field(ui("Nombre de la reserva"),pileName),secretField)
 newActions.append(createSubmit,btn(ui("Cancelar"),()=>{editor.hidden=true;secret.value='';create.focus()}))
 newForm.append(locationControls,newFields,elem('small',ui("El código no se sincroniza con Google Drive ni se incluye en la copia JSON."),'muted'),newActions)
 editor.append(elem('h2',ui("Nuevo depósito")),newForm)
 newForm.addEventListener('submit',async e=>{
  e.preventDefault();if(createSubmit.disabled)return
  const site=manual?null:known.find(x=>x.id===picker?.value&& (showAll||x.faction===state.faction))
  const depotType=manual?manualType.value:site?.type
  const label=manual?(clean(manualName.value,100)?`${clean(manualName.value,100)} · ${siteLabels[depotType]}`:''):(site?.location||'')
  const p=normalizePile({war:state.war,faction:state.faction,location:label,stockpile:pileName.value,visibility:visibility.value,depotType})
  if(!label){notice(ui("Elige una instalación o indica la ubicación manualmente."));return}
  if(!p){notice(ui("Escribe el nombre de la reserva."));return}
  const typed=p.visibility==='private'?secret.value.trim():''
  createSubmit.disabled=true
  expanded.add(slotKey(p));filterText=''
  const ok=await commit(next=>createDepotPile(next,p))
  createSubmit.disabled=false
  if(!ok)return
  secret.value=''
  try{if(typed)writeCode(slotKey(p),typed,codeKey)}catch{notice(ui("Depósito creado. No se pudo guardar el código."));return}
  // The committed redraw may precede writing a code kept in separate storage.
  if(typed)paintCurrentCode(slotKey(p))
  notice(ui("Depósito creado."))
 })
 function paintCurrentCode(token){
  const current=root.querySelector?.('[data-depot-code-index]')
  if(current&&typeof current.depotCodeRefresh==='function')current.depotCodeRefresh(token)
 }
 function addForm(p){
  const form=elem('form','','depot-form depot-add-form')
  const pickerHost=elem('div','','depot-item-picker')
  const qty=input({type:'number',min:1,max:MAX,step:1,required:true,value:'1'})
  const unit=select([],'')
  const formatField=field(ui("Formato"),unit)
  const status=elem('small','','muted')
  const fields=elem('div','','fields')
  const actions=elem('div','','depot-actions'), save=submit(ui("Guardar entrada"))
  let byKey
  const groupsFor=rows=>depotCategories.map(label=>({label:ui(label),entries:rows.filter(x=>x.category===label).map(x=>({...x,icon:depotIconFor(x.name,x.fixedFormat??(x.formats.includes('crate')?'crate':'unit'),x.category),role:[x.role,x.alias].filter(Boolean).join(' ')}))})).filter(g=>g.entries.length)
  function syncItem(key){
   const row=byKey.get(key),old=unit.value
   const formats=row?.formats??[]
   unit.replaceChildren(...formats.map(value=>Object.assign(elem('option',formatName(value)),{value})))
   unit.value=formats.includes(old)?old:formats[0]||''
   formatField.hidden=!row||Boolean(row.fixedFormat)
   status.textContent=row
    ?`${row.fixedFormat?formatName(row.fixedFormat)+' · ':''}${ui('Categoría: {category}',{category:ui(row.category)})}`
    :ui("Selecciona un artículo compatible.")
   save.disabled=!formats.length
  }
  let picker
  function mount(){
   if(picker)return
   const rows=stockpileItemOptions(p)
   byKey=new Map(rows.map(x=>[x.key,x]))
   picker=mountVehiclePicker(pickerHost,groupsFor(rows),{foldGroups:true,closeOnPick:true,requireSelection:true,searchLabel:ui('Buscar artículo del depósito'),onChange:syncItem})
   syncItem(picker.value)
  }
  fields.append(field(ui("Cantidad"),qty),formatField)
  actions.append(save,btn(ui("Cancelar"),()=>{form.hidden=true;adding.delete(p.key)}))
  form.append(elem('h3',ui("Artículo")),pickerHost,fields,status,actions)
  form.hidden=!adding.has(p.key)
  if(!form.hidden)mount()
  form.addEventListener('submit',async e=>{
   e.preventDefault();if(save.disabled||!picker)return
   const row=byKey.get(picker.value)
   if(!row||!row.formats.includes(unit.value)){notice(ui("Selecciona un artículo y un formato compatibles."));return}
   const values={id:id(),item:row.name,quantity:Number(qty.value),unit:unit.value}
   save.disabled=true
   filterText='';expanded.add(p.key);adding.delete(p.key)
   const ok=await commit(next=>depositVerified(next,p,values))
   save.disabled=false
   if(ok)notice(ui("Cantidad añadida al depósito."))
   else adding.add(p.key)
  })
  return {form,open(){mount();pickerHost.querySelector('button')?.focus()}}
 }
 function entryTile(p,entry){
  const tile=elem('div','','depot-tile')
  const title=stockpileItemTitle(p,entry)
  tile.dataset.entry=entry.id
  const head=elem('div','','depot-tile-header')
  const remove=btn('×',()=>confirmRemoval(remove),'depot-remove')
  remove.title=ui("Eliminar entrada")
  remove.setAttribute('aria-label',ui('Eliminar {item} del depósito',{item:title}))
  head.append(elem('strong',title,'depot-tile-title'),remove)
  const amount=elem('p',amountLabel(entry),'depot-current')
  const details=elem('div','','depot-tile-details')
  const icon=elem('img','','depot-item-icon')
  icon.alt='';icon.width=32;icon.height=32;icon.loading='lazy';icon.decoding='async'
  icon.src=depotIconSource(depotIconFor(canonical(entry.item),entry.unit,storageCategory(entry.item,p)))
  details.append(amount,icon)
  const editor=elem('details','','depot-edit')
  const summary=elem('summary',ui("Editar"))
  summary.setAttribute('aria-label',ui('Editar {item}',{item:title}))
  const form=elem('form','','depot-tile-form')
  const adjusters=elem('div','','depot-adjusters')
  adjusters.setAttribute('role','group')
  adjusters.setAttribute('aria-label','Ajustar '+title)
  const limit=allowedFormats(entry.item,p).includes(entry.unit)?MAX:entry.quantity
  const qty=input({type:'number',value:String(entry.quantity),min:0,max:limit,step:1,required:true,inputMode:'numeric',className:'depot-qty-input'})
  qty.setAttribute('aria-label',entry.unit==='crate'?ui("Cantidad de cajas"):ui("Cantidad de unidades"))
  function step(delta){
   const signed=(delta<0?'−':'+')+Math.abs(delta)
   const button=btn(signed,()=>{
    const draft=qty.valueAsNumber
    qty.value=String(adjustDepotDraft(draft,entry.quantity,delta,limit))
   },Math.abs(delta)===5?'depot-step small-step':'depot-step')
   const what=ui(entry.unit==='crate'?(Math.abs(delta)===1?'caja':'cajas'):(Math.abs(delta)===1?'unidad':'unidades'))
   button.setAttribute('aria-label',`${delta<0?'Restar':'Sumar'} ${Math.abs(delta)} ${what}`)
   return button
  }
  adjusters.append(step(-5),step(-1),qty,step(1),step(5))
  const save=submit(ui("Guardar cantidad"))
  const actions=elem('div','','depot-edit-actions')
  actions.append(save,btn(ui("Cancelar"),()=>{
   qty.value=String(entry.quantity);editor.open=false;summary.focus({preventScroll:true})
  }))
  form.append(adjusters,actions)
  editor.append(summary,form)
  tile.append(head,details,editor)
  async function saveQuantity(quantity,confirmed=false){
   expanded.add(p.key)
   return commit(next=>setDepotItemQuantity(next,p,entry.id,quantity,{expected:entry.quantity,confirmed}))
  }
  function confirmRemoval(trigger){
   if(document.querySelector('dialog[open]'))return
   const modal=elem('dialog','','depot-remove-dialog'), messageId='depot-remove-heading'
   const titleNode=elem('h2',ui("¿Eliminar la entrada?"));titleNode.id=messageId
   modal.setAttribute('aria-labelledby',messageId)
   const actions=elem('div','','depot-actions')
   const cancel=btn(ui("Cancelar"),()=>modal.close())
   const accept=btn(ui("Sí, eliminar"),async ()=>{
    if(accept.disabled)return
    accept.disabled=true
    const ok=await saveQuantity(0,true)
    modal.close()
    if(ok)notice(ui("Entrada eliminada del depósito."))
   },'danger')
   actions.append(cancel,accept)
   modal.append(titleNode,elem('p',ui('Se quitará «{item}» ({qty}) de este depósito. El depósito seguirá guardado.',{item:title,qty:amountLabel(entry)})),actions)
   modal.addEventListener('close',()=>{modal.remove();if(trigger.isConnected)trigger.focus({preventScroll:true})},{once:true})
   document.body.append(modal)
   modal.showModal();cancel.focus()
  }
  form.addEventListener('submit',async e=>{
   e.preventDefault();if(save.disabled)return
   const count=qty.valueAsNumber
   if(!Number.isSafeInteger(count)||count<0||count>limit){notice(ui("Revisa la cantidad. Tiene que ser un número entero válido."));return}
   if(count===0){confirmRemoval(save);return}
   if(count===entry.quantity){editor.open=false;return}
   save.disabled=true
   await saveQuantity(count)
   save.disabled=false
  })
  return tile
 }
 const refreshCodes=new Map()
 listing.setAttribute('data-depot-code-index','')
 listing.depotCodeRefresh=token=>refreshCodes.get(token)?.()
 function paint(){
  listing.replaceChildren();refreshCodes.clear()
  const filtered=collectDepots(state.depots,state,filterText)
  if(!filtered.length){listing.append(elem('section',filterText?ui("No hay depósitos que coincidan."):ui("No hay depósitos guardados para esta guerra y facción."),'panel muted'));return}
  for(const loc of filtered){
   const area=elem('section','','depot-city')
   const title=elem('h2',loc.name)
   const kinds=new Set(loc.stockpiles.map(p=>p.depotType??null))
   const explicit=kinds.size===1?[...kinds][0]:null
   const iconId=explicit?depotMapIconId(explicit):kinds.size===1&&kinds.has(null)
     ?loc.name.split(' · ').map(siteMapIconId).find(id=>[33,52,88].includes(id)):null
   const original=mapIconPath(iconId)
   if(original){
    const art=elem('img')
    Object.assign(art,{src:original,alt:'',width:22,height:22,loading:'lazy'})
    title.classList.add('item-name-icon')
    title.replaceChildren(elem('span',loc.name),art)
   }
   area.append(title)
   for(const p of loc.stockpiles){
    const card=elem('details','','card depot-stockpile')
    card.open=expanded.has(p.key)||Boolean(filterText)
    const summary=elem('summary')
    const name=elem('span','','depot-name')
    name.append(elem('strong',p.name),elem('small',qualifier(p),'pill'))
    summary.append(name,elem('small',countLabel(p.entries.length,'entrada','entradas'),'depot-count'))
    const body=elem('div','','depot-body')
    const stocked=elem('div','','depot-inventory'), actions=elem('div','','depot-actions')
    const editorData=addForm(p)
    const add=btn(ui("Añadir contenido"),()=>{
     editorData.form.hidden=!editorData.form.hidden
     if(!editorData.form.hidden){adding.add(p.key);editorData.open()}else adding.delete(p.key)
    },'primary')
    actions.append(add)
    const code=p.visibility==='private'?codeBox(p,notice,codeKey):null
    if(code){
     const wrapper=elem('div');wrapper.append(code.box);actions.append(wrapper)
     refreshCodes.set(p.key,()=>{const fresh=codeBox(p,notice,codeKey);wrapper.replaceChildren(fresh.box);code.mask=fresh.mask})
    }
    const displayEntries=p.entries.length>0
    if(displayEntries){
     const groups=new Map()
     for(const row of p.entries){
      const cat=storageCategory(row.item,p)
      if(!groups.has(cat))groups.set(cat,[])
      groups.get(cat).push(row)
     }
     for(const category of depotCategories){
      const rows=groups.get(category)
      if(!rows)continue
      const group=elem('section','','depot-category')
      group.append(elem('h3',ui(category)))
      const tiles=elem('div','','depot-grid')
      for(const row of rows.sort((a,b)=>a.item.localeCompare(b.item,'es')||a.unit.localeCompare(b.unit)))tiles.append(entryTile(p,row))
      group.append(tiles)
      stocked.append(group)
     }
    }else stocked.append(elem('p',ui("Depósito vacío. Puedes añadir contenido cuando quieras."),'muted depot-empty'))
    const deleteButton=btn(ui("Eliminar depósito"),async ()=>{
     if(filterText.trim())return;
     const rows=(state.depots??[]).filter(x=>slotKey(x)===p.key)
     if(!globalThis.confirm(ui('¿Eliminar «{name}», todo su contenido anotado y su código local si tiene?',{name:p.name})))return
     if(!await commit(next=>deleteDepotPile(next,p,JSON.stringify(rows))))return
     try{if(p.visibility==='private')writeCode(p.key,'',codeKey)}catch{notice(ui("Depósito eliminado. No se pudo borrar el código local."));return}
     expanded.delete(p.key);adding.delete(p.key);notice(ui("Depósito eliminado."))
    },'danger')
    const footer=elem('div','','depot-footer');footer.append(deleteButton)
    if(filterText.trim()){
     deleteButton.disabled=true
     footer.append(elem('p',ui("Para eliminar el depósito, limpia el filtro de búsqueda."),'muted depot-filter-note'))
    }
    body.append(actions)
    if(!p.depotType){
     const legacy=elem('details','','depot-legacy-type')
     const legacyTitle=elem('summary',ui("Identificar instalación · ficha anterior"))
     const legacyForm=elem('form','','depot-form')
     const pick=select(Object.entries(siteLabels),locationType(p))
     legacyForm.append(field(ui("Tipo de instalación"),pick),submit(ui("Guardar tipo")))
     legacyForm.addEventListener('submit',async e=>{
      e.preventDefault()
      const type=pick.value
      if(!Object.hasOwn(siteLabels,type))return
      if(await commit(next=>{
       if(!depotScope(p,next)||!exists(next,p))throw Error(ui("Este depósito ya no está disponible."))
       const current=(next.depotPiles??[]).find(x=>slotKey(x)===p.key)
       if(current)current.depotType=type
       else ensurePile(next,{...p,depotType:type})
      }))notice(ui("Tipo de instalación guardado."))
     })
     legacy.append(legacyTitle,legacyForm);body.append(legacy)
    }
    body.append(editorData.form)
    body.append(stocked,footer)
    card.append(summary,body)
    card.addEventListener('toggle',()=>{
     if(!filterText){if(card.open)expanded.add(p.key);else expanded.delete(p.key)}
     if(!card.open)code?.mask()
    })
    area.append(card)
   }
   listing.append(area)
  }
 }
 search.addEventListener('input',()=>{filterText=search.value;paint()})
 paint()
}
