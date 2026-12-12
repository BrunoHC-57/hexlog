import {ui} from './i18n.mjs?v=0.1.83';
import {mapIconPath,mapIconAttribution} from './map-icon-art.mjs?v=0.1.56'
import {inlineSpecificItemName} from './depot-icons.mjs?v=0.1.87'
const siteIds = new Map([
 ['factory',34],['fábrica de ciudad',34],['mass production factory',51],['fábrica de producción en masa',51],
 ['garage',12],['garaje',12],['refinery',17],['refinería',17],['refinería de ciudad',17],
 ['shipyard',18],['astillero',18],['construction yard',39],['patio de construcción',39],
 ['seaport',52],['puerto marítimo',52],['storage depot',33],['depósito terrestre',33],
 ['aircraft depot',88],['depósito aéreo',88],['aircraft factory',89],['fábrica de aeronaves',89],
 ['hospital',11],['engineering center',19],['centro de ingeniería',19],
])
const depotIds = new Map([['storage',33],['seaport',52],['aircraft',88]])
export const depotMapIconId=type=>depotIds.get(type)??null
export function siteMapIconId(site){
 const k=String(site??'').split(' · ',1)[0].trim().toLocaleLowerCase('es')
 return siteIds.get(k)??null
}
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export function inlineSiteName(text, site=text){
 const original=mapIconPath(siteMapIconId(site))
 if(!original)return inlineSpecificItemName(text,site)
 return `<span class="item-name-icon"><span>${escape(text)}</span><img src="${original}" alt="" aria-hidden="true" width="22" height="22" loading="lazy" decoding="async"></span>`
}
export function siteArtCredits(){
 const {source,license,licenseName}=mapIconAttribution
 return `<small>${ui('Iconos del mapa de Siege Camp / Clapfoot, convertidos a PNG y con color adaptado.')} <a href="${source}" target="_blank" rel="noopener noreferrer">${ui('Archivos oficiales')}</a> · <a href="${license}" target="_blank" rel="noopener noreferrer">${licenseName}</a>. <a href="https://foxhole.wiki.gg/wiki/Icons" target="_blank" rel="noopener noreferrer">${ui('Ver los iconos de inventario en la Wiki')}</a>.</small>`
}
