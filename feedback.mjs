// Comentarios sin servidor: HEXLOG no recibe ni guarda nada. El formulario solo prepara
// el texto y tú lo envías desde tu propio correo o lo publicas en GitHub.
export const FEEDBACK_EMAIL = 'hexlog.web@gmail.com';
export const FEEDBACK_ISSUES_URL = 'https://github.com/BrunoHC-57/hexlog/issues/new';
const MAILTO_LIMIT = 1800; // por encima, muchos clientes de correo cortan el cuerpo
const scopes = Object.freeze(['general','projects','calc','stock','map','diary','settings']);
const strings = {
 es: {
  bugs: 'Reportar un error', ideas: 'Enviar una sugerencia', about: 'Comentarios', section: 'Sección', title: 'Título breve', details: '¿Qué pasó?', expected: '¿Qué esperabas que pasara?', proposal: '¿Qué cambiarías y para qué te serviría?', close: 'Cerrar',
  mail: 'Abrir en mi correo', copy: 'Copiar texto', github: 'Publicar en GitHub (público)',
  privacy: 'HEXLOG no recibe este formulario: se abre en tu correo o en GitHub y lo envías tú. Si usas el correo, quien lo reciba verá tu dirección; en GitHub el mensaje es público. No incluyas datos personales ni códigos de depósitos.',
  invalid: 'Revisa los campos obligatorios.', emailFound: 'Quita la dirección de correo del texto antes de continuar.',
  opened: 'Se abrió tu correo. Si no aparece, usa «Copiar texto» y envíalo a ', copied: 'Texto copiado. Pégalo en un correo a ', long: 'El texto es largo: lo copié al portapapeles. Pégalo en el correo que se abrirá.', copyFail: 'No pude copiar automáticamente. Selecciona el texto y cópialo a mano.', ghOpened: 'Se abrió GitHub en otra pestaña.',
  general:'General',projects:'Proyectos',calc:'Calculadora',stock:'Depósitos',map:'Mapa',diary:'Diario de guerra',settings:'Ajustes',
 },en: {
  bugs:'Report a bug',ideas:'Suggest an improvement',about:'Feedback',section:'Section',title:'Short title',details:'What happened?',expected:'What did you expect to happen?',proposal:'What would you change, and why?',close:'Close',
  mail:'Open in my email',copy:'Copy text',github:'Post on GitHub (public)',
  privacy:'HEXLOG does not receive this form: it opens in your email or on GitHub and you send it yourself. By email, the recipient sees your address; on GitHub the message is public. Do not include personal information or stockpile codes.',
  invalid:'Check the required fields.',emailFound:'Remove the email address from the text before continuing.',
  opened:'Your email app should have opened. If not, use “Copy text” and send it to ',copied:'Text copied. Paste it into an email to ',long:'The text is long, so I copied it to your clipboard. Paste it into the email that opens.',copyFail:'I could not copy automatically. Select the text and copy it by hand.',ghOpened:'GitHub opened in another tab.',
  general:'General',projects:'Projects',calc:'Calculator',stock:'Depots',map:'Map',diary:'War diary',settings:'Settings',
 },
};
const bounds = {title:120,details:2400,expected:1200};
function field(input,key,required){
 const raw=input[key]??'';
 if(typeof raw!=='string')throw new Error('invalid');
 const value=raw.trim();
 if((required&&!value)||value.length>bounds[key])throw new Error('invalid');
 return value;
}
export function normalizeFeedback(input,{version,language}){
 const {type,section}=input;
 if(!['bug','idea'].includes(type)||!scopes.includes(section)||!/^\d+\.\d+\.\d+$/.test(version??''))throw new Error('invalid');
 const title=field(input,'title',true), details=field(input,'details',true);
 const expected=type==='bug'?field(input,'expected',true):'';
 // Evita que se cuelen direcciones de correo en el texto libre.
 const address=/[\p{L}\p{N}._%+'-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/u;
 if([title,details,expected].some(text=>address.test(text.normalize('NFKC'))))throw new Error('emailFound');
 return {type,section,title,details,...(expected?{expected}:{}),version,language:language==='en'?'en':'es'};
}
const clean=text=>String(text).replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g,' ').trim();
export function buildSubject(p){return (p.type==='bug'?'[HEXLOG ERROR] ':'[HEXLOG SUGERENCIA] ')+clean(p.title)}
export function buildBody(p){
 const lines=['Sección: '+p.section,'HEXLOG '+p.version+' · '+p.language,'',p.details];
 if(p.expected)lines.push('','Resultado esperado:',p.expected);
 return lines.join('\n');
}
export function mailtoUrl(p,{withBody=true}={}){
 const q='subject='+encodeURIComponent(buildSubject(p))+(withBody?'&body='+encodeURIComponent(buildBody(p)):'');
 return 'mailto:'+FEEDBACK_EMAIL+'?'+q;
}
export function issueUrl(p){
 const label=p.type==='bug'?'bug':'enhancement';
 return FEEDBACK_ISSUES_URL+'?title='+encodeURIComponent(clean(p.title))+'&body='+encodeURIComponent(buildBody(p))+'&labels='+label;
}
async function copyText(text,doc){
 try{await globalThis.navigator.clipboard.writeText(text);return true}catch{}
 try{
  const area=doc.createElement('textarea');area.value=text;area.setAttribute('readonly','');area.style.position='fixed';area.style.opacity='0';
  doc.body.append(area);area.select();const ok=doc.execCommand('copy');area.remove();return ok;
 }catch{return false}
}
export function mountFeedback({links,dialog,language,route,version}){
 if(!links||!dialog)return {refresh(){}};
 let type='bug', result='';
 const form=dialog.querySelector('form'), section=form.elements.section;
 const status=dialog.querySelector('[data-feedback-status]');
 const translate=()=>strings[language()==='en'?'en':'es'];
 function refresh(){
  const m=translate(), selected=section.value;
  for(const node of [...links.querySelectorAll('[data-feedback-copy]'),...dialog.querySelectorAll('[data-feedback-copy]')]){
   let key=node.dataset.feedbackCopy;
   if(key==='heading')key=type==='bug'?'bugs':'ideas';
   if(key==='detail-label')key=type==='bug'?'details':'proposal';
   node.textContent=m[key];
  }
  links.setAttribute('aria-label',m.about);
  section.replaceChildren(...scopes.map(value=>{const option=section.ownerDocument.createElement('option');option.value=value;option.textContent=m[value];return option}));
  section.value=scopes.includes(selected)?selected:'general';
  form.querySelector('[data-feedback-expected]').hidden=type!=='bug';
  form.elements.expected.required=type==='bug';
  status.textContent=result?(m[result]??'')+(['opened','copied'].includes(result)?FEEDBACK_EMAIL:''):'';
 }
 function open(next){
  type=next;result='';form.reset();refresh();
  section.value=scopes.includes(route())?route():'general';
  dialog.showModal();
 }
 function payload(){
  if(!form.reportValidity())return null;
  try{return normalizeFeedback({type,...Object.fromEntries(new FormData(form))},{version,language:language()})}
  catch(error){result=error?.message==='emailFound'?'emailFound':'invalid';refresh();return null}
 }
 let trigger=null;
 for(const link of links.querySelectorAll('a[data-feedback-type]'))link.addEventListener('click',e=>{e.preventDefault();trigger=link;open(link.dataset.feedbackType)});
 dialog.addEventListener('close',()=>trigger?.focus());
 dialog.querySelector('[data-feedback-close]').addEventListener('click',()=>dialog.close());
 form.addEventListener('submit',async e=>{
  e.preventDefault();
  const p=payload();if(!p)return;
  const short=mailtoUrl(p).length<=MAILTO_LIMIT;
  if(!short)await copyText(buildBody(p),dialog.ownerDocument);
  globalThis.location.href=mailtoUrl(p,{withBody:short});
  result=short?'opened':'long';refresh();
 });
 dialog.querySelector('[data-feedback-act="copy"]').addEventListener('click',async()=>{
  const p=payload();if(!p)return;
  const ok=await copyText(buildSubject(p)+'\n\n'+buildBody(p),dialog.ownerDocument);
  result=ok?'copied':'copyFail';refresh();
 });
 dialog.querySelector('[data-feedback-act="github"]').addEventListener('click',()=>{
  const p=payload();if(!p)return;
  globalThis.open(issueUrl(p),'_blank','noopener,noreferrer');
  result='ghOpened';refresh();
 });
 refresh();return {refresh};
}
