import {ui} from './i18n.mjs?v=0.1.83';
export const diaryActions = Object.freeze({destroyed:'Destruidos',built:'Construidos','partisan-destroyed':'Destruidos',stolen:'Robados'})
export const diaryWorlds = Object.freeze({able:'ABLE',charlie:'CHARLIE'})
export const allDiaryWars = 'all'
export const currentDiaryWar = 'able:current'
const collator = new Intl.Collator('es',{numeric:true,sensitivity:'base'})
export const diaryWorld = e => Object.hasOwn(diaryWorlds,e?.world) ? e.world : 'able'
export const diaryWarKey = e => `${diaryWorld(e)}:${e.war}`
export const parseDiaryWar = value => /^[0-9]{1,6}$/.test(value) && Number(value)>0 ? String(Number(value)) : ''
export const diaryQty = e => Number.isSafeInteger(Number(e?.quantity)) && Number(e.quantity)>0 ? Number(e.quantity) : 0
const valid = e => e?.id && e.war!=null && Object.hasOwn(diaryActions,e.type)
export function diaryFilterOptions(entries, activeWar, type) {
  const keys = new Map()
  for (const e of entries) {
    if (valid(e)&&e.type===type&&diaryQty(e)>0) keys.set(diaryWarKey(e),{world:diaryWorld(e),war:String(e.war)})
  }
  const options = [[allDiaryWars,ui('Todas las guerras')]]
  if (keys.delete(`able:${activeWar}`)) options.push([currentDiaryWar,ui('Guerra actual · ABLE {war}',{war:activeWar})])
  for (const world of Object.keys(diaryWorlds)) {
    for (const [k,e] of [...keys].filter(([,e])=>e.world===world).sort(([,a],[,b])=>collator.compare(b.war,a.war))) {
      options.push([k,`${diaryWorlds[world]}${ui(' · Guerra ')}${e.war}`])
    }
  }
  return options
}
export function diaryHistory(entries, type, scope, activeWar) {
  return entries.filter(e=>{
    if (!valid(e)||e.type!==type) return false
    if (scope===allDiaryWars) return true
    if (scope===currentDiaryWar) return diaryWorld(e)==='able'&&String(e.war)===String(activeWar)
    return scope===diaryWarKey(e)
  }).sort((a,b)=>(Date.parse(b.at)||0)-(Date.parse(a.at)||0))
}
const modelKey = value => String(value??'').normalize('NFD')
  .replace(/\p{Diacritic}/gu,'').replace(/["'‘’“”]/g,'').trim().replace(/\s+/g,' ').toLocaleLowerCase('es')
export function diaryTotals(list, groups=[]) {
  const catalogNames = new Map(groups.flatMap(g=>g.entries).map(e=>[modelKey(e.name),e]))
  const cards = new Map()
  let total=0
  for (const entry of list) {
    const n=diaryQty(entry), k=modelKey(entry.name)
    if (!n||!k) continue
    const model=catalogNames.get(k)
    const card=cards.get(k)??{name:model?.name??String(entry.name).trim(),quantity:0,icon:model?.icon,records:[]}
    card.records.push(entry)
    card.quantity+=n
    total+=n
    cards.set(k,card)
  }
  return {total,cards:[...cards.values()].sort((a,b)=>b.quantity-a.quantity||collator.compare(a.name,b.name))}
}

export function removeDiaryRecord(entries, expected) {
  const list = Array.isArray(entries)?entries:[]
  const found = list.filter(entry=>entry?.id===expected?.id)
  const fields = ['id','name','quantity','type','war','world','at','notes']
  if (!expected?.id||found.length!==1||!fields.every(field=>Object.is(found[0][field],expected[field]))) {
    throw Error(ui('Este registro ya cambió o no se puede identificar. Vuelve a abrir el recuento.'))
  }
  return list.filter(entry=>entry!==found[0])
}
