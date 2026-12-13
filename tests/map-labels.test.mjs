import test from 'node:test'
import assert from 'node:assert/strict'
import {labelsThatFit,namedTownBases} from '../map-labels.mjs'
import {normalizeMarkers} from '../extras.mjs'
const t=(text,x,y,mapMarkerType='Major')=>({text,x,y,mapMarkerType})
const b=(iconType,x,y,flags=0)=>({iconType,x,y,flags,teamId:'WARDENS'})
test('map shows named public victory towns without inventing capitals',()=>{
 const places=[t('West',.2,.3),t('East',.7,.3),t('Minor',.7,.31,'Minor'),t('Relic',.5,.5)]
 const data={mapItems:[b(56,.21,.31),b(57,.70,.31,0x29),b(45,.5,.5,1),b(58,.2,.9,1)]}
 assert.deepEqual(namedTownBases(places,data).map(p=>[p.text,p.victory]),[['East',true],['West',false]])
 assert.deepEqual(namedTownBases(places,{}),[])
 assert.deepEqual(namedTownBases([t('A',.25,.25),t('B',.35,.25)],{mapItems:[b(58,.3,.25,1)]}),[])
})
test('overlapping names are hidden when zoomed out and can reappear when separated',()=>{
 const box=(left,top)=>({left,right:left+70,top,bottom:top+20,width:70,height:20})
 assert.deepEqual(labelsThatFit([box(0,0),box(69,0),box(0,29),box(76,0)],8),[true,false,true,false])
 assert.deepEqual(labelsThatFit([box(0,0),box(82,0),box(0,29)],8),[true,true,true])
})
test('different art for aircraft depots, aircraft factories, relic and forward bases',()=>{
 const points=normalizeMarkers({mapItems:[88,89,45,8,56].map(i=>b(i,.5,.5))})
 assert.deepEqual(points.map(m=>m.icon),['aircraft-depot','aircraft-factory','relic-base','rally-base','town-hall'])
 assert.ok(points.every(m=>m.team==='Warden'))
})
test('a label cut by the viewport cannot hide a valid visible label on a narrow map',()=>{
 const box=(left,top)=>({left,right:left+70,top,bottom:top+20,width:70,height:20})
 const frame={left:0,top:0,right:320,bottom:190}
 assert.deepEqual(labelsThatFit([box(-20,5),box(8,5),box(280,5),box(211,162),box(211,172)],6,frame),[false,true,false,true,false])
})
