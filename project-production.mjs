import {ui,formatUI} from './i18n.mjs?v=0.1.83';
import {inlineSiteName} from './site-icon-art.mjs?v=0.1.87';
import {inlineItemName} from './depot-icons.mjs?v=0.1.87';
const fmt = {format:formatUI};
const clean = v => typeof v==='string'?v.trim():'';
export function renderProjectProduction(rows,{label=()=>'',open=false}={}){
 const planned=(Array.isArray(rows)?rows:[]).filter(r=>r&&r.kind!=='chassis'&&Number.isSafeInteger(r.requested)&&r.requested>0);
 if(!planned.length)return '';
 const content=planned.map(r=>{
  const title=clean(label(r.id))||clean(r.name)||clean(r.id),site=clean(r.site),route=clean(r.routeName);
  const where=[site,route&&route!==site?route:''].filter(Boolean).map(uiText=>ui(uiText)).join(' · ');
  const actual=Number.isSafeInteger(r.produced)?r.produced:r.requested;
  const liters=n=>fmt.format(n)+' L';
  const qty=r.unit==='L'
   ?actual>r.requested
    ?`<strong>${liters(r.requested)} ${ui('solicitados')}</strong><small>${ui('Salen ')}${liters(actual)} (+${liters(actual-r.requested)})</small>`
    :`<strong>${liters(r.requested)}</strong>`
   :actual>r.requested?`<strong>${fmt.format(r.requested)} ${ui('solicitadas')}</strong><small>${ui('Salen ')}${fmt.format(actual)} (+${fmt.format(actual-r.requested)})</small>`:`<strong>${fmt.format(r.requested)} ${ui('ud.')}</strong>`;
  return `<li class="project-production-row"><div><strong>${inlineItemName(title,title)}</strong>${where?`<small>${inlineSiteName(where,site)}</small>`:''}</div><div class="project-production-quantity">${qty}</div></li>`;
 }).join('');
 return `<details class="panel project-production"${open?' open':''}><summary><strong>${ui("Plan de fabricación")}</strong></summary><ul>${content}</ul></details>`;
}
