import test from 'node:test'
import assert from 'node:assert/strict'
import {normalizeDepot, matchesDepot, collectDepots, createDepotPile, addDepotItem, withdrawDepotItem, deleteDepotPile, depotCategory, stockpileItemOptions, setDepotItemQuantity, adjustDepotDraft} from '../depots.mjs'
import {initial,validate} from '../state.mjs'

const state={war:'143',faction:'colonial'}
const entry={id:'a',...state,location:'  Sableport ',stockpile:' Tanques  ',visibility:'private',item:'  Tank  personal',quantity:3,unit:'crate'}

test('normaliza la entrada con cantidades enteras y omite cualquier código',()=>{
 const actual=normalizeDepot({...entry,code:'secret'})
 assert.deepEqual(actual,{...entry,location:'Sableport',stockpile:'Tanques',item:'Tank personal'})
 for(const quantity of [0,-1,1.3,1e9+1,'3',Infinity]) assert.equal(normalizeDepot({...entry,quantity}),null)
 assert.equal(normalizeDepot({...entry,quantity:1e9}).quantity,1e9)
 assert.equal(normalizeDepot({...entry,visibility:'public',stockpile:'Puerto público'}).stockpile,'Puerto público')
 assert.equal(normalizeDepot({...entry,visibility:'public',stockpile:''}).stockpile,'Público')
 assert.equal(normalizeDepot({...entry,visibility:'private',stockpile:' '}),null)
})
test('un mismo artículo dentro de una reserva se agrupa sin mezclar cajas y piezas',()=>{
 const a=normalizeDepot(entry)
 assert(matchesDepot(a,{...a,item:'TANK PERSONAL',location:'sableport',stockpile:'tanques'}))
 assert(!matchesDepot(a,{...a,unit:'unit'}))
 assert(!matchesDepot(a,{...a,visibility:'public',stockpile:'Público'}))
 assert(!matchesDepot(a,{...a,war:'142'}))
})
test('solo aparecen ubicaciones activas para el bando/guerra y el filtro',()=>{
 const rows=[entry,{...entry,id:'b',location:'SABLEPORT',stockpile:'Público',visibility:'public',item:'Bmats'},
  {...entry,id:'c',faction:'warden',location:'Linn Mercy'}, {...entry,id:'d',war:'142',location:'Terminus'},
  {...entry,id:'e',location:'Origin',quantity:0}]
 const all=collectDepots(rows,state)
 assert.equal(all.length,1);assert.equal(all[0].name,'Sableport')
 assert.equal(all[0].stockpiles.length,2)
 assert.equal(collectDepots(rows,state,'reserve').length,0)
 assert.equal(collectDepots(rows,state,'tanques')[0].stockpiles.length,1)
 assert.equal(collectDepots(rows,state,'bmats')[0].stockpiles[0].entries[0].item,'Bmats')
})

test('un depósito se crea vacío, se conserva vacío y las cajas no se mezclan con unidades',()=>{
 const data=initial()
 const p=createDepotPile(data,{...state,location:'Sableport',stockpile:'Blindados',visibility:'private',code:'neverExport'})
 assert.deepEqual(collectDepots(data.depots,data)[0].stockpiles[0].entries,[])
 assert.throws(()=>createDepotPile(data,{...p,location:'SABLEPORT'}),/Ya tienes/)
 assert(!JSON.stringify(data).includes('neverExport'))
 addDepotItem(data,p,{id:'crates',item:'Spatha',unit:'crate',quantity:3})
 addDepotItem(data,p,{id:'same',item:'85K-a “Spatha”',unit:'crate',quantity:2})
 addDepotItem(data,p,{id:'units',item:'Spatha',unit:'unit',quantity:1})
 assert.deepEqual(data.depots.map(r=>[r.item,r.quantity,r.unit]),[['85K-a “Spatha”',5,'crate'],['85K-a “Spatha”',1,'unit']])
 for(const n of [0,-1,1.5,6])assert.throws(()=>withdrawDepotItem(data,p,'crates',n))
 assert.equal(withdrawDepotItem(data,p,'crates',2),3)
 assert.equal(withdrawDepotItem(data,p,'crates',3),0)
 assert.equal(withdrawDepotItem(data,p,'units',1),0)
 const snapshot=validate(JSON.parse(JSON.stringify(data)))
 assert.equal(snapshot.depots.length,0)
 assert.equal(collectDepots(snapshot.depots,snapshot)[0].stockpiles[0].name,'Blindados')
})

test('una ficha anterior y su identidad quedan al retirar la última caja; no se mueve a otra guerra',()=>{
 const data={...initial(),depots:[normalizeDepot(entry)]}
 const p=collectDepots(data.depots,data)[0].stockpiles[0]
 const before=p.key
 assert.equal(withdrawDepotItem(data,p,'a',3),0)
 const after=collectDepots(data.depots,data)[0].stockpiles[0]
 assert.equal(after.key,before)
 assert.equal(after.entries.length,0)
 assert.throws(()=>addDepotItem({...data,war:'144'},p,{item:'Bmats',unit:'crate',quantity:1}))
 assert.equal(collectDepots(data.depots,{...data,war:'144'}).length,0)
})

test('categorías conocidas, personalización y códigos ausentes de la copia',()=>{
 assert.equal(depotCategory('120mm'),'Heavy Ammunition')
 assert.equal(depotCategory('Basic Materials'),'Resource')
 assert.equal(depotCategory('Assembly Materials I'),'Resource')
 assert.equal(depotCategory('Spatha'),'Vehicles')
 assert.equal(depotCategory('Gas Mask'),'Utility')
 assert.equal(depotCategory('Bandages'),'Medical')
 assert.equal(depotCategory('Artículo personal'),'Otros')
 const data=initial(), p=createDepotPile(data,{...state,location:'Sableport',stockpile:'Blindados',visibility:'private'})
 addDepotItem(data,p,{item:'Artículo personal',unit:'crate',quantity:1,category:'Utility'})
 data.depotPiles[0].code='secretPile'
 data.depots[0].code='secretItem'
 const clean=validate(data)
 assert.equal(clean.depots[0].category,'Utility')
 assert(!JSON.stringify(clean).includes('secret'))
 assert.throws(()=>deleteDepotPile(data,p,'[]'),/contenido ha cambiado/)
 deleteDepotPile(data,p,JSON.stringify(data.depots))
 assert.deepEqual(collectDepots(data.depots,data),[])
})

test('vehicle crate entries are searchable distinct options and not multiplied into vehicles',()=>{
 const data=initial()
 const p=createDepotPile(data,{...state,location:'Test inland',stockpile:'Blindados',visibility:'private',depotType:'storage'})
 const entries=stockpileItemOptions(p)
 const twins=entries.filter(x=>x.name.includes('Falchion'))
 assert.deepEqual(twins.map(x=>[x.title.startsWith('Caja de '),x.fixedFormat]),[[true,'crate'],[false,'unit']])
 assert.notEqual(twins[0].key,twins[1].key)
 const spatha=entries.filter(x=>x.name.includes('Spatha'))
 assert.deepEqual(spatha.map(x=>x.fixedFormat),['unit'])
 const shells=entries.find(x=>x.name==='120mm')
 assert.deepEqual(shells.formats,['crate'])
 addDepotItem(data,p,{id:'crates',item:twins[0].name,unit:twins[0].fixedFormat,quantity:2})
 addDepotItem(data,p,{id:'units',item:twins[1].name,unit:twins[1].fixedFormat,quantity:4})
 assert.equal(setDepotItemQuantity(data,p,'units',adjustDepotDraft(4,4,5),{expected:4}),9)
 assert.equal(setDepotItemQuantity(data,p,'units',adjustDepotDraft(9,9,-1),{expected:9}),8)
 assert.equal(setDepotItemQuantity(data,p,'crates',adjustDepotDraft(2,2,1),{expected:2}),3)
 assert.equal(adjustDepotDraft(3,3,-5),0)
 assert.throws(()=>setDepotItemQuantity(data,p,'crates',0,{expected:3}),/Confirma/)
 assert.equal(data.depots.find(r=>r.id==='crates').quantity,3)
 assert.equal(setDepotItemQuantity(data,p,'crates',0,{expected:3,confirmed:true}),0)
 assert.deepEqual(data.depots.map(r=>[r.unit,r.quantity]),[['unit',8]])
 assert.equal(collectDepots(data.depots,data)[0].stockpiles[0].name,'Blindados')
 assert.throws(()=>setDepotItemQuantity(data,p,'units',-1),/entera/)
 assert.throws(()=>setDepotItemQuantity(data,p,'units',3,{expected:4}),/otra pestaña/)
 assert.throws(()=>setDepotItemQuantity(data,p,'units',0,{expected:4,confirmed:true}),/otra pestaña/)
 assert.equal(data.depots.find(r=>r.id==='units').quantity,8)
 assert.equal(adjustDepotDraft(NaN,8,1),9)
})
