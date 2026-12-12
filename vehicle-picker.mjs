import {ui,formatUI} from './i18n.mjs?v=0.1.83';
import {depotIconSource} from './depot-icons.mjs?v=0.1.87'
import {mapIconPath} from './map-icon-art.mjs?v=0.1.56'
let serial = 0

const iconId = value => typeof value === 'string' && /^[a-z]+(?:-[a-z]+)*$/.test(value) ? value : ''

const searchable = text => String(text ?? '').normalize('NFD')
  .replace(/\p{Diacritic}/gu, '').replace(/(?<=\d)[,.](?=\d)/g, '')
  .toLocaleLowerCase('es')

export function filterVehicleGroups(groups, query = '') {
  const tokens = searchable(query).trim().split(/\s+/).filter(Boolean)
  const seen = new Set()
  return (Array.isArray(groups) ? groups : []).flatMap(group => {
    const label = typeof group?.label === 'string' ? group.label.trim() : ''
    const section = typeof group?.section === 'string' ? group.section.trim() : ''
    const entries = (Array.isArray(group?.entries) ? group.entries : []).flatMap(entry => {
      if (!entry || typeof entry.key !== 'string' || !entry.key || seen.has(entry.key) ||
          typeof entry.title !== 'string' || !entry.title.trim()) return []
      const {key} = entry
      seen.add(key)
      const title = entry.title.trim()
      const ammo = typeof entry.ammo === 'string' ? entry.ammo.trim() : ''
      const role = typeof entry.role === 'string' ? entry.role.trim() : ''
      const haystack = searchable([title, ammo, role, label, section, key].join(' '))
      return tokens.every(token => haystack.includes(token)) ? [{key,title,ammo,...(iconId(entry.icon) ? {icon:entry.icon} : {}),...(mapIconPath(entry.mapIconId)?{mapIconId:entry.mapIconId}:{})}] : []
    })
    return entries.length ? [{label, entries, ...(section ? {section} : {})}] : []
  })
}

function node(tag, name = '', text) {
  const n = document.createElement(tag)
  if (name) n.className = name
  if (text !== undefined) n.textContent = text
  return n
}
function button(name) {
  const b = node('button', name)
  b.type = 'button'
  return b
}
function label(n, entry, empty = ui("No hay vehículos disponibles")) {
  const title = node('strong', 'hxv-title', entry?.title ?? empty)
  n.replaceChildren(title)
  if (entry?.ammo) n.append(node('span', 'hxv-ammo', entry.ammo))
}

function icon(entry) {
  const original=mapIconPath(entry?.mapIconId)
  if (!original&&!entry?.icon) return []
  const img = node('img', 'hxv-icon')
  img.src = original??depotIconSource(entry.icon)
  img.alt = ''
  img.setAttribute('aria-hidden', 'true')
  img.width = img.height = 24
  img.loading = 'lazy'
  img.decoding = 'async'
  return [img]
}

export function mountVehiclePicker(container, groups, {defaultKey, labelledBy, onChange = () => {}, closeOnPick = false, closeOnBlur = true, alwaysOpen = false, foldGroups = false, requireSelection = false, clearSelectionOnFilter = false, emptyLabel = ui("Elegir artículo"), noOptionsLabel = ui("No hay vehículos disponibles"), searchLabel = ui("Buscar vehículo, tipo o munición")} = {}) {
  const all = filterVehicleGroups(groups).flatMap(group => group.entries)
  let current = all.find(entry => entry.key === defaultKey) ?? (requireSelection ? null : all[0]) ?? null
  let rows = []
  let active = -1
  let opened = false
  const expandedGroups = new Set()
  const expandedSections = new Set()

  const uid = 'hxv-' + (++serial)
  const shell = node('div', 'hxv-picker')
  const hidden = node('input')
  hidden.type = 'hidden'
  hidden.name = 'product'
  hidden.value = current?.key ?? ''
  const trigger = alwaysOpen ? node('div', 'hxv-static') : button('hxv-trigger')
  if (!alwaysOpen) {
    trigger.disabled = !all.length
    trigger.setAttribute('aria-expanded', 'false')
    if (!foldGroups) trigger.setAttribute('aria-haspopup', 'listbox')
    trigger.setAttribute('aria-controls', uid + '-list')
  }
  const triggerLabel = node('span', 'hxv-selected')
  triggerLabel.id = uid + '-selected'
  if (labelledBy && !alwaysOpen) trigger.setAttribute('aria-labelledby', labelledBy + ' ' + triggerLabel.id)
  const indicator = node('span', 'hxv-indicator', '⌄')
  indicator.setAttribute('aria-hidden', 'true')
  function paintTrigger() {
    label(triggerLabel, current, all.length&&requireSelection?emptyLabel:noOptionsLabel)
    trigger.replaceChildren(triggerLabel, ...(!alwaysOpen ? [indicator] : []), ...icon(current))
  }
  paintTrigger()

  const body = node('div', 'hxv-body')
  body.hidden = true
  const filter = node('input', 'hxv-filter')
  filter.type = 'search'
  filter.placeholder = searchLabel
  filter.autocomplete = 'off'
  filter.setAttribute('aria-label', searchLabel)
  filter.setAttribute('aria-controls', uid + '-list')
  const results = node('div', 'hxv-results')
  results.id = uid + '-list'
  results.setAttribute('role', foldGroups ? 'group' : 'listbox')
  results.setAttribute('aria-label', alwaysOpen || closeOnPick ? 'Ítems agrupados' : 'Vehículos agrupados')
  const status = node('p', 'hxv-status')
  status.setAttribute('role', 'status')
  body.append(filter, results, status)
  const style = node('style', '', `
.hxv-picker{display:grid;min-width:0;gap:.45rem;max-width:100%}
.hxv-picker [hidden]{display:none!important}
.hxv-picker .hxv-trigger,.hxv-picker .hxv-static,.hxv-picker .hxv-option{width:100%;text-align:left;min-width:0}
.hxv-picker .hxv-trigger{display:flex;align-items:center;justify-content:space-between;gap:.6rem;font-weight:450}
.hxv-picker .hxv-static{display:flex;align-items:center;gap:.6rem;background:var(--raised);border:1px solid var(--border);border-radius:7px;padding:.42rem .65rem}\n.hxv-picker .hxv-static+.hxv-body .hxv-results{scrollbar-gutter:stable}\n.hxv-picker .hxv-trigger[aria-expanded=true]{border-color:var(--accent)}
.hxv-picker .hxv-selected,.hxv-picker .hxv-caption{display:flex;gap:.2rem .55rem;align-items:baseline;flex-wrap:wrap;min-width:0}
.hxv-picker .hxv-title,.hxv-picker .hxv-ammo{overflow-wrap:anywhere;white-space:normal}
.hxv-picker .hxv-ammo{color:#a7abb2;font-size:.88em;font-weight:450}
.hxv-picker .hxv-icon{display:block;width:24px;height:24px;flex:none;margin-inline-start:auto;object-fit:contain;pointer-events:none}
.hxv-picker .hxv-selected{flex:1}
.hxv-picker .hxv-indicator{flex:none;color:var(--muted);font-size:1.13rem}
.hxv-picker .hxv-body{display:grid;gap:.42rem;border:1px solid var(--border);border-radius:.7rem;padding:.45rem;background:var(--panel);min-width:0}
.hxv-picker .hxv-filter{width:100%;min-width:0}
.hxv-picker .hxv-results{max-height:min(37vh,21rem);overflow:auto;overscroll-behavior:contain}
.hxv-picker .hxv-group-title{color:var(--muted);margin:0;padding:.48rem .3rem .28rem;font-size:.86rem;font-weight:700}
.hxv-picker .hxv-group:not(:first-child){border-top:1px solid var(--border);margin-top:.28rem}
.hxv-picker .hxv-category{border-bottom:1px solid var(--border)}
.hxv-picker .hxv-category:last-child{border-bottom:0}
.hxv-picker .hxv-category-title{min-height:44px;display:grid;grid-template-columns:1rem minmax(0,1fr) auto;align-items:center;gap:.45rem;color:var(--text);padding:.4rem .3rem;font-size:.88rem;font-weight:650;list-style:none}
.hxv-picker .hxv-category-title::-webkit-details-marker{display:none}
.hxv-picker .hxv-category-title::before{content:'+';color:var(--accent);text-align:center}
.hxv-picker .hxv-category[open]>.hxv-category-title::before{content:'−'}
.hxv-picker .hxv-category-title:hover{color:var(--accent)}
.hxv-picker .hxv-section:not(:first-child){border-top:1px solid var(--border)}
.hxv-picker .hxv-section-title{font-size:.94rem}
.hxv-picker .hxv-section-content{padding-inline-start:.6rem}
.hxv-picker .hxv-section:not([open]) .hxv-section-content{display:none}
.hxv-picker .hxv-category-list{padding:0 0 .35rem .7rem;display:grid}
.hxv-picker .hxv-category-count{font-variant-numeric:tabular-nums}
.hxv-picker .hxv-option{display:flex;align-items:center;gap:.6rem;border:1px solid transparent;background:transparent;min-height:44px;padding:.42rem .45rem}
.hxv-picker .hxv-option:hover,.hxv-picker .hxv-option:focus-visible{border-color:var(--accent)}
.hxv-picker .hxv-option[aria-selected=true]{background:var(--accent-bg);border-color:var(--border)}
.hxv-picker .hxv-status{min-height:1em;font-size:.84rem;margin:0;color:var(--muted)}
`)
  shell.append(style, hidden, trigger, body)
  container.replaceChildren(shell)

  const visibleIndices = () => rows.flatMap((row,index)=>(!row.disclosure||row.disclosure.open)&&(!row.section||row.section.open)?[index]:[])
  function focusEdge(last=false) {
    const indices=visibleIndices()
    if(indices.length) setActive(last?indices.at(-1):indices[0],true)
    else if(foldGroups){
      const categories=Array.from(results.children)
      const disclosure=last?categories.at(-1):categories[0]
      disclosure?.children[0]?.focus({preventScroll:true})
    }
  }

  function setActive(index, focus = false) {
    if (!rows.length) return
    const ix = Math.max(0, Math.min(rows.length - 1, index))
    if (!foldGroups && active >= 0 && rows[active]) rows[active].button.tabIndex = -1
    active = ix
    const b = rows[ix].button
    b.tabIndex = 0
    if (focus) {
      b.focus({preventScroll: true})
      b.scrollIntoView({block: 'nearest'})
    }
  }

  function paint() {
    const matches = filterVehicleGroups(groups, filter.value)
    if (clearSelectionOnFilter && current && !matches.some(group => group.entries.some(entry => entry.key === current.key))) {
      current = null
      hidden.value = ''
      paintTrigger()
      onChange('')
    }
    results.replaceChildren()
    rows = []
    active = -1
    const searching=!!filter.value.trim()
    const sections = new Map()
    for (const [i, group] of matches.entries()) {
      if (foldGroups&&group.section&&!sections.has(group.section)) {
        const container=node('details','hxv-section')
        const summary=node('summary','hxv-category-title hxv-section-title')
        const name=node('span','',group.section)
        summary.append(name)
        const content=node('div','hxv-section-content')
        container.append(summary,content)
        container.open=searching||expandedSections.has(group.section)
        container.addEventListener('toggle',()=>{
          if(searching||!container.isConnected)return
          if(container.open) expandedSections.add(group.section)
          else expandedSections.delete(group.section)
        })
        sections.set(group.section,{container,content})
        results.append(container)
      }
      const section=foldGroups?sections.get(group.section):null
      const groupName=group.label||'Otros vehículos'
      const groupKey = section ? JSON.stringify([group.section,groupName]) : groupName
      const parent=node(foldGroups?'details':'div',foldGroups?'hxv-category':'hxv-group')
      const title=node(foldGroups?'summary':'p', foldGroups?'hxv-category-title':'hxv-group-title')
      title.id=uid+'-group-'+i
      let options=parent
      if(foldGroups){
        const name=node('span','',groupName)
        const count=node('small','hxv-category-count',String(group.entries.length))
        count.setAttribute('aria-label',`${group.entries.length} ${group.entries.length===1?ui("ítem"):ui("ítems")}`)
        title.append(name,count)
        parent.open=searching||expandedGroups.has(groupKey)
        options=node('div','hxv-category-list')
        options.setAttribute('role','listbox')
        options.setAttribute('aria-labelledby',title.id)
        parent.append(title,options)
        parent.addEventListener('toggle',()=>{
          if(searching||parent.isConnected===false)return
          if(parent.open)expandedGroups.add(groupKey)
          else expandedGroups.delete(groupKey)
        })
      }else{
        parent.setAttribute('role','group')
        parent.setAttribute('aria-labelledby',title.id)
        title.textContent=groupName
        parent.append(title)
      }
      for (const entry of group.entries) {
        const index = rows.length
        const b = button('hxv-option')
        b.setAttribute('role','option')
        b.setAttribute('aria-selected', String(entry.key === current?.key))
        b.tabIndex = foldGroups?0:-1
        const caption = node('span','hxv-caption')
        label(caption, entry)
        b.append(caption, ...icon(entry))
        b.addEventListener('focus', () => setActive(index))
        b.addEventListener('click', () => choose(entry))
        b.addEventListener('keydown', event => {
          if (event.key === 'Enter') {
            event.preventDefault()
            choose(entry)
          } else optionKeys(event)
        })
        rows.push({entry,button:b,disclosure:foldGroups?parent:null,section:section?.container})
        options.append(b)
      }
      ;(section?.content??results).append(parent)
    }
    const visible=visibleIndices()
    const selected=visible.find(index=>rows[index].entry.key===current?.key)
    if(visible.length)setActive(selected??visible[0])
    status.textContent=rows.length?(foldGroups&&!searching
      ?`${matches.length} ${matches.length===1?ui("categoría"):ui("categorías")} · ${rows.length} ${rows.length===1?ui("ítem"):ui("ítems")}`
      :rows.length+(rows.length===1?ui(" opción"):ui(" opciones"))):ui("No hay resultados para esta búsqueda.")
  }

  function show(where = 'search') {
    if ((!alwaysOpen && !all.length) || opened) return
    opened = true
    if (!alwaysOpen) trigger.setAttribute('aria-expanded', 'true')
    body.hidden = false
    filter.value = ''
    paint()
    if (where === 'first') focusEdge()
    else if (where === 'last') focusEdge(true)
    else if (where === 'search') filter.focus()
  }

  function hide(returnFocus = false) {
    if (!opened || alwaysOpen) return
    opened = false
    trigger.setAttribute('aria-expanded', 'false')
    body.hidden = true
    if (returnFocus) trigger.focus({preventScroll: true})
  }

  function choose(entry) {
    const changed = current?.key !== entry.key
    current = entry
    hidden.value = entry.key
    paintTrigger()
    const index = rows.findIndex(row => row.entry.key === entry.key)
    for (const row of rows) row.button.setAttribute('aria-selected', String(row.entry.key === entry.key))
    if (index >= 0) {
      setActive(index)
      const selectedRow = rows[index].button
      if (document.activeElement !== selectedRow) selectedRow.focus({preventScroll: true})
    }
    if (changed) onChange(entry.key)
    if (closeOnPick) hide(true)
  }

  function optionKeys(event) {
    const visible=visibleIndices()
    if(!visible.length)return
    let next=visible.indexOf(active)
    if(event.key==='ArrowDown')next++
    else if(event.key==='ArrowUp')next--
    else if(event.key==='Home')next=0
    else if(event.key==='End')next=visible.length-1
    else return
    event.preventDefault()
    setActive(visible[Math.max(0,Math.min(visible.length-1,next))],true)
  }

  if (!alwaysOpen) {
    trigger.addEventListener('click', () => opened ? hide(false) : show())
    trigger.addEventListener('keydown', event => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    if (opened) focusEdge(event.key==='ArrowUp')
    else show(event.key === 'ArrowDown' ? 'first' : 'last')
    })
  }
  filter.addEventListener('input', paint)
  filter.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      event.preventDefault()
      const visible=visibleIndices()
      const target=visible.includes(active)?active:visible[0]
      if(target!==undefined)choose(rows[target].entry)
      return
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    focusEdge(event.key==='ArrowUp')
  })
  shell.addEventListener('keydown', event => {
    if (alwaysOpen || !opened || event.key !== 'Escape') return
    event.preventDefault()
    event.stopPropagation()
    hide(true)
  })

  if (closeOnPick && !alwaysOpen) {
    if(closeOnBlur) shell.addEventListener('focusout', event => { if (!shell.contains(event.relatedTarget)) hide() })
    container.closest('dialog')?.addEventListener('pointerdown', event => {
      if (!shell.contains(event.target)) hide()
    })
  }
  if (alwaysOpen) show('none')
  return {get value() { return hidden.value }, close: () => hide()}
}
