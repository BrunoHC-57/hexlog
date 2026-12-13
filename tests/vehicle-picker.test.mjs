import test from 'node:test'
import assert from 'node:assert/strict'
import {filterVehicleGroups,mountVehiclePicker} from '../vehicle-picker.mjs'

const groups=[
 {label:'Tanques de Lanzamiento',entries:[
  {key:'ares',title:'O-75b Ares',ammo:'2 × 75 mm',role:'SHT'},
  {key:'hasta',title:'Hasta',ammo:'94,5 mm',role:'Cazacarros'},
 ]},
 {label:'Avión',entries:[
  {key:'siren',title:'Daimon Siren',ammo:'Tenta',role:'Torpedero'},
  {key:'zealot',title:'Zealot',ammo:'',role:'Transporte'},
 ]},
]

test('filtra por título, rol, munición, acentos y categoría',()=>{
 assert.deepEqual(filterVehicleGroups(groups,'cazacarros 94.5').flatMap(g=>g.entries.map(e=>e.key)), ['hasta'])
 assert.deepEqual(filterVehicleGroups(groups,'avion torpe').flatMap(g=>g.entries.map(e=>e.key)), ['siren'])
 assert.deepEqual(filterVehicleGroups(groups,'No existe'),[])
})
class El {
 constructor(tag){this.tagName=tag;this.children=[];this.handlers={};this.attributes={};}
 set textContent(value){this.text=String(value)}
 get textContent(){return this.text}
 append(...nodes){this.children.push(...nodes)}
 replaceChildren(...nodes){this.children=nodes}
 addEventListener(name,fn){this.handlers[name]=fn}
 setAttribute(key,value){this.attributes[key]=value}
 getAttribute(key){return this.attributes[key]}
 focus(){globalThis.document.activeElement=this}
 scrollIntoView(){this.scrollCalls=(this.scrollCalls??0)+1}
 closest(){return null}
 contains(el){return el===this || this.children.some(n=>n.contains(el))}
}
const e=key=>({key,defaultPrevented:false,stopped:false,preventDefault(){this.defaultPrevented=true},stopPropagation(){this.stopped=true}})
const query=(el,fn)=>[...(fn(el)?[el]:[]),...el.children.flatMap(n=>query(n,fn))]
const css=(root,c)=>query(root,n=>n.className===c)

test('valor inicial oculto; botones separados, teclado, Escape y callback solo al cambiar',()=>{
 globalThis.document={createElement:tag=>new El(tag),activeElement:null}
 const root=new El('root')
 const changes=[]
 const api=mountVehiclePicker(root,groups,{defaultKey:'hasta',onChange:k=>changes.push(k)})
 const [input]=query(root,n=>n.name==='product')
 const [trigger]=css(root,'hxv-trigger')
 const [box]=css(root,'hxv-body')
 const [filter]=css(root,'hxv-filter')
 assert.equal(input.value,'hasta')
 assert.equal(css(root,'hxv-ammo')[0].textContent,'94,5 mm')
 assert.equal(css(root,'hxv-title')[0].textContent,'Hasta')
 assert.equal(trigger.type,'button')
 assert.deepEqual(changes,[])
 assert(box.hidden)

 trigger.handlers.click()
 assert.equal(globalThis.document.activeElement,filter)
 assert.equal(trigger.getAttribute('aria-expanded'),'true')
 assert.equal(css(root,'hxv-option').length,4)
 let key=e('ArrowDown')
 filter.handlers.keydown(key)
 assert(key.defaultPrevented)
 assert.equal(globalThis.document.activeElement,css(root,'hxv-option')[0])
 key=e('End')
 globalThis.document.activeElement.handlers.keydown(key)
 assert.equal(globalThis.document.activeElement,css(root,'hxv-option')[3])
 const esc=e('Escape')
 css(root,'hxv-picker')[0].handlers.keydown(esc)
 assert(esc.stopped && esc.defaultPrevented)
 assert(box.hidden)
 assert.equal(globalThis.document.activeElement,trigger)

 trigger.handlers.click()
 filter.value='Tenta'
 filter.handlers.input()
 assert.equal(css(root,'hxv-option').length,1)
 key=e('Enter')
 filter.handlers.keydown(key)
 assert(key.defaultPrevented)
 assert.deepEqual(changes,['siren'])
 assert.equal(css(root,'hxv-ammo')[0].textContent,'Tenta')
 assert.equal(api.value,'siren')
 assert.equal(input.value,'siren')
 assert(!box.hidden)
 assert.equal(filter.value,'Tenta')
 const selected=css(root,'hxv-option')[0]
 assert.equal(selected.getAttribute('aria-selected'),'true')
 assert.equal(globalThis.document.activeElement,selected)
 assert.equal(selected.scrollCalls,undefined)

 const picker=css(root,'hxv-picker')[0]
 const outside=new El('input')
 outside.focus()
 picker.handlers.focusout?.({relatedTarget:outside})
 assert(!box.hidden)
 assert.equal(css(root,'hxv-option')[0],selected)

 filter.value=''
 filter.handlers.input()
 const options=css(root,'hxv-option')
 options[0].focus()
 options[0].handlers.focus()
 key=e('Enter')
 options[0].handlers.keydown(key)
 assert(key.defaultPrevented)
 assert.equal(api.value,'ares')
 assert.deepEqual(changes,['siren','ares'])
 assert.equal(options[0].getAttribute('aria-selected'),'true')
 assert.equal(options[2].getAttribute('aria-selected'),'false')
 assert(!box.hidden)
 assert.equal(globalThis.document.activeElement,options[0])
 trigger.handlers.click()
 assert(box.hidden)
})

test('filtra grupos vacíos y el selector vacío no crea una opción falsa',()=>{
 globalThis.document={createElement:tag=>new El(tag),activeElement:null}
 const root=new El('root')
 const api=mountVehiclePicker(root,[],{defaultKey:'nada'})
 assert.equal(api.value,'')
 assert(css(root,'hxv-trigger')[0].disabled)
 assert(css(root,'hxv-body')[0].hidden)
})

test('en Calculadora la lista arranca abierta y sigue visible al seleccionar o salir del campo',()=>{
 globalThis.document={createElement:tag=>new El(tag),activeElement:null}
 const root=new El('root')
 const changes=[]
 const api=mountVehiclePicker(root,groups,{defaultKey:'hasta',alwaysOpen:true,onChange:k=>changes.push(k)})
 const [list]=css(root,'hxv-body')
 const [filter]=css(root,'hxv-filter')
 assert.equal(css(root,'hxv-trigger').length,0)
 assert.equal(css(root,'hxv-static').length,1)
 assert.equal(list.hidden,false)
 assert.equal(css(root,'hxv-option').length,4)
 filter.value='Tenta'
 filter.handlers.input()
 css(root,'hxv-option')[0].handlers.click()
 const [picker]=css(root,'hxv-picker')
 picker.handlers.focusout?.({relatedTarget:new El('input')})
 assert.equal(list.hidden,false)
 assert.equal(filter.value,'Tenta')
 assert.equal(api.value,'siren')
 assert.deepEqual(changes,['siren'])
})

test('categorías compactas: empieza plegado, la búsqueda expande coincidencias y al borrar restaura la selección de categorías',()=>{
 globalThis.document={createElement:tag=>new El(tag),activeElement:null}
 const root=new El('root')
 const changes=[]
 mountVehiclePicker(root,groups,{defaultKey:'hasta',alwaysOpen:true,foldGroups:true,onChange:k=>changes.push(k)})
 const [filter]=css(root,'hxv-filter')
 const cat=()=>css(root,'hxv-category')
 assert.equal(cat().length,2)
 assert(cat().every(x=>!x.open))
 cat()[0].open=true
 cat()[0].handlers.toggle()
 filter.value='Tenta'
 filter.handlers.input()
 assert.equal(cat().length,1)
 assert.equal(cat()[0].open,true)
 const found=css(root,'hxv-option')[0]
 found.handlers.click()
 assert.deepEqual(changes,['siren'])
 assert.equal(cat()[0].open,true)
 filter.value=''
 filter.handlers.input()
 assert.equal(cat().length,2)
 assert.equal(cat()[0].open,true)
 assert.equal(cat()[1].open,false)
});

test('Depósitos no añade una opción inicial hasta que el usuario la selecciona',()=>{
 globalThis.document={createElement:tag=>new El(tag),activeElement:null}
 const root=new El('root')
 const changes=[]
 const api=mountVehiclePicker(root,groups,{requireSelection:true,foldGroups:true,onChange:k=>changes.push(k)})
 assert.equal(api.value,'')
 const [trigger]=css(root,'hxv-trigger')
 assert.equal(trigger.disabled,false)
 assert.equal(css(root,'hxv-title')[0].textContent,'Elegir artículo')
 trigger.handlers.click()
 const [filter]=css(root,'hxv-filter')
 filter.value='Tenta'
 filter.handlers.input()
 css(root,'hxv-option')[0].handlers.click()
 assert.equal(api.value,'siren')
 assert.deepEqual(changes,['siren'])
});

test('el icono local va al final de las opciones y cambia al seleccionar sin modificar el texto',()=>{
 globalThis.document={createElement:tag=>new El(tag),activeElement:null}
 const root=new El('root')
 const items=[{label:'Depósitos',entries:[
  {key:'tank',title:'Falchion',ammo:'40 mm',icon:'tanque'},
  {key:'crate',title:'Caja de Falchion',icon:'caja-grande'},
  {key:'unsafe',title:'Nombre',icon:'../../external'},
 ]}]
 mountVehiclePicker(root,items,{defaultKey:'tank',closeOnPick:true})
 const [trigger]=css(root,'hxv-trigger')
 const img=()=>trigger.children.at(-1)
 assert.equal(img().src,'./depot-icons/tanque.svg')
 assert.equal(img().getAttribute('aria-hidden'),'true')
 assert.equal(img().alt,'')
 trigger.handlers.click()
 const [tank,crate,unsafe]=css(root,'hxv-option')
 assert.equal(tank.children[0].children[1].textContent,'40 mm')
 assert.equal(crate.children.at(-1).src,'./depot-icons/caja-grande.svg')
 assert.equal(css(unsafe,'hxv-icon').length,0)
 crate.handlers.click()
 assert.equal(img().src,'./depot-icons/caja-grande.svg')
 assert.equal(css(root,'hxv-body')[0].hidden,true)
})

test('la calculadora exige elegir y limpia la selección al quedar fuera de la búsqueda',()=>{
 globalThis.document={createElement:tag=>new El(tag),activeElement:null}
 const root=new El('root'),changes=[]
 const api=mountVehiclePicker(root,groups,{requireSelection:true,clearSelectionOnFilter:true,alwaysOpen:true,foldGroups:true,onChange:k=>changes.push(k)})
 const [filter]=css(root,'hxv-filter')
 const search=value=>{filter.value=value;filter.handlers.input()}
 assert.equal(api.value,'')
 search('Siren')
 assert.equal(api.value,'')
 css(root,'hxv-option')[0].handlers.click()
 assert.equal(api.value,'siren')
 search('Avión')
 assert.equal(api.value,'siren')
 search('Ares')
 assert.equal(api.value,'')
 assert.deepEqual(changes,['siren',''])
 filter.handlers.keydown(e('Enter'))
 assert.equal(api.value,'ares')
 search('sin coincidencias')
 assert.equal(api.value,'')
 search('')
 assert.equal(api.value,'')
})
