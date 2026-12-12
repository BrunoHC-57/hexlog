// Public markers only: https://clapfoot.github.io/warapi/#map-data-schema
export const factionOpacityKey = 'hexlog.map.faction-opacity.v1'
export const defaultFactionOpacity = 47
export function factionOpacity(value) {
  if (value==null || String(value).trim()==='' || !Number.isFinite(Number(value))) return defaultFactionOpacity
  return Math.min(100,Math.max(0,Math.round(Number(value))))
}

export const publicSuperstructures = Object.freeze([
  {key:'storm',label:'Storm Cannon',icon:'structure-storm-cannon'},
  {key:'intel',label:'Centro de inteligencia',icon:'structure-intelligence-center'},
  {key:'weather',label:'Estación meteorológica',icon:'structure-weather-station'},
  {key:'radar',label:'Radar aéreo',icon:'structure-sc-three'},
  {key:'rocket',label:'Silo de cohetes',icon:'bunker'},
])
const structureTypes = new Map([[59,'storm'],[60,'intel'],[83,'weather'],[90,'radar'],[37,'rocket'],[72,'rocket']])
const faction = team => team==='COLONIALS'||team==='COLONIAL'?'colonial':team==='WARDENS'||team==='WARDEN'?'warden':null
const line = () => ({vp:0, structures:Object.fromEntries(publicSuperstructures.map(({key})=>[key,0])),total:0})
const bit = (item,flag) => Number.isInteger(item.flags) && (item.flags&flag)!==0
const validPos = ({x,y})=>Number.isFinite(x)&&x>=0&&x<=1&&Number.isFinite(y)&&y>=0&&y<=1

export function regionScore(dynamic) {
  if (!Array.isArray(dynamic?.mapItems)) return null
  const result={colonial:line(),warden:line(),scorched:0,hiddenOwners:0}
  const vc=new Map(), structures=new Map()
  for (const item of dynamic.mapItems) {
    if (!item || !validPos(item)) continue
    const site=item.x.toFixed(5)+':'+item.y.toFixed(5)
    const team=faction(item.teamId)
    if (bit(item,0x01)) {
      const record=vc.get(site)??{teams:new Set(),scorched:false}
      record.scorched ||= bit(item,0x10)
      if(team)record.teams.add(team)
      vc.set(site,record)
    }
    const kind=structureTypes.get(item.iconType)
    if (!kind || bit(item,0x04) || bit(item,0x10)) continue
    const key=kind+':'+site
    const record=structures.get(key)??{kind,teams:new Set()}
    if(team)record.teams.add(team)
    structures.set(key,record)
  }
  for(const record of vc.values()){
    const [team]=record.teams
    if(record.scorched)result.scorched++
    else if(record.teams.size===1)result[team].vp++
  }
  if(Number.isSafeInteger(dynamic.scorchedVictoryTowns))result.scorched=Math.max(result.scorched,dynamic.scorchedVictoryTowns)
  for(const {kind,teams} of structures.values()){
    const [team]=teams
    if(teams.size!==1){result.hiddenOwners++;continue}
    result[team].structures[kind]++
    result[team].total++
  }
  return result
}
export function warScore(ids, data, war, freshWar=true){
  const result={colonial:line(),warden:line(),covered:0,stale:0,regions:new Set(ids).size,needed:null,hiddenOwners:0}
  let scorched=0
  for(const id of new Set(ids)){
    const row=data.get(id)
    if(!row?.score)continue
    result.covered++
    if(!row.fresh)result.stale++
    scorched+=row.score.scorched
    result.hiddenOwners+=row.score.hiddenOwners
    for(const team of ['colonial','warden']){
      const to=result[team], from=row.score[team]
      to.vp+=from.vp
      to.total+=from.total
      for(const {key} of publicSuperstructures)to.structures[key]+=from.structures[key]
    }
  }
  if(freshWar&&result.regions&&result.covered===result.regions&&!result.stale&&Number.isSafeInteger(war?.requiredVictoryTowns)&&war.requiredVictoryTowns>0)result.needed=Math.max(0,war.requiredVictoryTowns-scorched)
  return result
}
