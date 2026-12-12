const textKey=x=>String(x??'').normalize('NFD').toLowerCase().replace(/\p{Diacritic}/gu,'');
let serial=0;

export function catalogSuggestions(input,entries,onSelect=()=>{}){
 const host=document.createElement('span'), list=document.createElement('span');
 host.className='catalog-suggestions';
 list.className='catalog-suggestion-list';
 list.id='catalog-suggestions-'+(++serial);
 list.setAttribute('role','listbox');
 list.setAttribute('aria-label','Coincidencias del catálogo');
 list.hidden=true;
 input.setAttribute('role','combobox');
 input.setAttribute('autocomplete','off');
 input.setAttribute('aria-autocomplete','list');
 input.setAttribute('aria-controls',list.id);
 input.setAttribute('aria-expanded','false');
 host.append(input,list);
 const indexed=entries.map(e=>({entry:e,search:textKey([e.title,e.name,e.ammo,e.alias].join(' '))}));
 let visible=[], active=-1;
 function close(){
  list.hidden=true;
  input.setAttribute('aria-expanded','false');
  input.removeAttribute('aria-activedescendant');
 }
 function select(index){
  if(!visible[index])return;
  input.value=visible[index].name;
  input.focus({preventScroll:true});
  close();
  onSelect(visible[index]);
 }
 function mark(index){
  active=index;
  for(const [i,row] of Array.from(list.children).entries())row.setAttribute('aria-selected',String(index===i));
  if(active>=0){
   input.setAttribute('aria-activedescendant',list.children[active].id);
   list.children[active].scrollIntoView({block:'nearest'});
  }else input.removeAttribute('aria-activedescendant');
 }
 function paint(){
  const tokens=textKey(input.value).trim().split(/\s+/).filter(Boolean);
  if(!tokens.length){close();return;}
  visible=indexed.filter(r=>tokens.every(x=>r.search.includes(x))).slice(0,20).map(x=>x.entry);
  list.replaceChildren(...visible.map((row,i)=>{
   const item=document.createElement('span');
   item.id=list.id+'-option-'+i;
   item.setAttribute('role','option');
   item.setAttribute('aria-selected','false');
   const title=document.createElement('strong');
   title.textContent=row.title;
   item.append(title);
   if(row.ammo){
    const ammo=document.createElement('small');
    ammo.textContent=row.ammo;
    item.append(ammo);
   }
   item.addEventListener('pointerdown',event=>event.preventDefault());
   item.addEventListener('click',()=>select(i));
   return item;
  }));
  list.hidden=!visible.length;
  input.setAttribute('aria-expanded',String(!!visible.length));
  mark(-1);
 }
 input.addEventListener('input',paint);
 input.addEventListener('blur',close);
 input.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!list.hidden){e.preventDefault();close();return;}
  if(e.key==='Enter'&&active>=0&&!list.hidden){e.preventDefault();select(active);return;}
  if(!['ArrowDown','ArrowUp'].includes(e.key))return;
  if(list.hidden)paint();
  if(!visible.length||list.hidden)return;
  e.preventDefault();
  const next=active===-1?(e.key==='ArrowDown'?0:visible.length-1)
   :Math.max(0,Math.min(visible.length-1,active+(e.key==='ArrowDown'?1:-1)));
  mark(next);
 });
 return host;
}
