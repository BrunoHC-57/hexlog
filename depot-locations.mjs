// Public ABLE map data: https://clapfoot.github.io/warapi/
const BASE='https://war-service-live.foxholeservices.com/api/worldconquest'
const kinds={33:'storage',52:'seaport',88:'aircraft'}
const labels={storage:'Storage Depot',seaport:'Seaport',aircraft:'Aircraft Depot'}
const names={DeadLandsHex:'Deadlands',AllodsBightHex:'Allod’s Bight',CallahansPassageHex:'Callahan’s Passage',CallumsCapeHex:'Callum’s Cape',FishermansRowHex:'Fisherman’s Row',KingsCageHex:'King’s Cage',MorgensCrossingHex:'Morgen’s Crossing',OlavisWakeHex:'Olavi’s Wake',PipersEnclaveHex:'Piper’s Enclave',ReaversPassHex:'Reaver’s Pass',TheFingersHex:'The Fingers'}
const regionLabel=key=>names[key]??key.replace(/Hex$/,'').replace(/([a-z])([A-Z])/g,'$1 $2')
const faction=team=>['COLONIAL','COLONIALS'].includes(team)?'colonial':['WARDEN','WARDENS'].includes(team)?'warden':null
const position=p=>[p?.x,p?.y].every(x=>Number.isFinite(x)&&x>=0&&x<=1)
const cmp=(a,b)=>a.localeCompare(b,'en',{numeric:true})
export function depotLocationsFromMap(region,staticData,dynamicData) {
 const human=regionLabel(region)
 const landmarks=(Array.isArray(staticData?.mapTextItems)?staticData.mapTextItems:[]).filter(p=>position(p)&&typeof p.text==='string'&&p.text.trim())
 const markers=new Map()
 for(const [data,live] of [[staticData,false],[dynamicData,true]]) for(const p of Array.isArray(data?.mapItems)?data.mapItems:[]) {
  if(!Object.hasOwn(kinds,p?.iconType)||!position(p))continue
  const type=kinds[p.iconType],id=`${region}:${p.iconType}:${p.x.toFixed(5)}:${p.y.toFixed(5)}`
  let nearest='',distance=.11**2
  for(const point of landmarks){
   const d=(point.x-p.x)**2+((point.y-p.y)*.8654)**2
   if(d<distance){distance=d;nearest=point.text.trim()}
  }
  const location=[nearest,labels[type],human].filter(Boolean).join(' · ')
  // Include known static structures in the all-locations picker, but never
  // claim current ownership without a matching dynamic record.
  markers.set(id,{id,location,type,faction:live?faction(p.teamId):null,region:human})
 }
 const counts=new Map(),seq=new Map()
 for(const row of markers.values())counts.set(row.location,(counts.get(row.location)||0)+1)
 return [...markers.values()].sort((a,b)=>cmp(a.id,b.id)).map(row=>{
  const key=row.location
  if(counts.get(key)>1){const next=(seq.get(key)||0)+1;seq.set(key,next);return {...row,location:`${key} (${next})`}}
  return row
 })
}
const displayOrder=['seaport','storage','aircraft']
const factionLabels={colonial:'Colonial',warden:'Warden'}
export function depotLocationGroups(locations,faction,showAll=false){
 return displayOrder.map(type=>({
  label:labels[type],
  entries:locations.filter(x=>x.type===type&&(showAll||x.faction===faction)).map(x=>{
   const title=x.location.split(' · ').filter(part=>part!==labels[type]).join(' · ')||x.location
   const owner=x.faction?factionLabels[x.faction]:'Sin facción confirmada'
   return {key:x.id,title,ammo:showAll?owner:'',role:[x.region,owner,type].filter(Boolean).join(' ')}
  })
 })).filter(g=>g.entries.length)
}
let memo,pending
async function collect(fetchImpl){
 async function get(path){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000)
  try{const r=await fetchImpl(BASE+path,{credentials:'omit',signal:controller.signal});return r.ok?await r.json():null}catch{return null}finally{clearTimeout(timer)}
 }
 const [warData,mapData]=await Promise.all([get('/war'),get('/maps')])
 const raw=warData?.warNumber,war=Number.isSafeInteger(raw)&&raw>0?String(raw):null
 if(!Array.isArray(mapData))return {war,locations:[],partial:true}
 const maps=[...new Set(mapData.filter(key=>typeof key==='string'&&/^[a-z0-9]+$/i.test(key)&&!/^HomeRegion[CW]$/.test(key)))]
 let partial=!war||!maps.length||mapData.some(key=>typeof key!=='string'||!/^[a-z0-9]+$/i.test(key)),cursor=0
 const results=[]
 await Promise.all(Array.from({length:Math.min(8,maps.length)},async()=>{
  while(cursor<maps.length){
   const key=maps[cursor++],path='/maps/'+encodeURIComponent(key)
   const [staticData,dynamicData]=await Promise.all([get(path+'/static'),get(path+'/dynamic/public')])
   if(!Array.isArray(staticData?.mapTextItems)||!Array.isArray(dynamicData?.mapItems))partial=true
   results.push(...depotLocationsFromMap(key,staticData,dynamicData))
  }
 }))
 return {war,locations:results.sort((a,b)=>cmp(a.location,b.location)||cmp(a.id,b.id)),partial}
}
export function loadDepotLocations({fetchImpl=globalThis.fetch}={}){
 if(fetchImpl!==globalThis.fetch)return collect(fetchImpl)
 if(memo&&Date.now()<memo.until)return Promise.resolve(memo.value)
 return pending??=(collect(fetchImpl).then(value=>{memo={value,until:Date.now()+(value.partial?60_000:300_000)};return value}).finally(()=>{pending=undefined}))
}
