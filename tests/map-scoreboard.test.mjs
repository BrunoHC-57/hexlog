import test from 'node:test'
import assert from 'node:assert/strict'
import {factionOpacity,regionScore,warScore} from '../map-scoreboard.mjs'

const m=(iconType,teamId,x,y,flags=0)=>({iconType,teamId,x,y,flags})
test('victory points follow documented flags, not town tier or winner',()=>{
  const data={mapItems:[
    m(58,'WARDENS',.1,.2,0x29),m(58,'WARDENS',.1,.2,0x29),
    m(56,'COLONIALS',.2,.2,1),m(45,'WARDENS',.3,.2,0),
    m(56,'NONE',.4,.2,1),m(56,'COLONIALS',.5,.2,0x11),
    m(56,'WARDENS',.5,.2,1),
  ],scorchedVictoryTowns:1}
  const score=regionScore(data)
  assert.deepEqual([score.colonial.vp,score.warden.vp,score.scorched],[1,1,1])
})
test('counts documented visible structures, deduplicates silos, omits targets, construction sites and unknown types',()=>{
 const score=regionScore({mapItems:[
   m(59,'COLONIALS',.1,.2),m(60,'WARDENS',.2,.2),m(83,'WARDENS',.3,.2),
   m(90,'COLONIALS',.4,.2),m(37,'WARDENS',.5,.2),m(72,'WARDENS',.5,.2),
   m(70,'WARDENS',.5,.2),m(71,'WARDENS',.5,.2),m(59,'COLONIALS',.6,.2,4),
   m(83,'NONE',.7,.2),m(97,'WARDENS',.8,.2),m(60,'COLONIALS',.8,.2,16),
 ],mapItemsC:[m(59,'COLONIALS',.1,.9)]})
 assert.deepEqual(score.colonial.structures,{storm:1,intel:0,weather:0,radar:1,rocket:0})
 assert.equal(score.colonial.total,2)
 assert.equal(score.warden.total,3)
 assert.equal(score.hiddenOwners,1)
})
test('unavailable, partial and stale data do not imply zero map counts or an exact victory target',()=>{
 assert.equal(regionScore(null),null)
 assert.equal(regionScore({}),null)
 const score=regionScore({mapItems:[],scorchedVictoryTowns:2})
 const data = new Map([['A',{score,fresh:true}],['B',{score:regionScore({mapItems:[]}),fresh:false}]])
 assert.deepEqual([warScore(['A','B','C'],data,{}).covered,warScore(['A','B'],data,{requiredVictoryTowns:34}).needed],[2,null])
 assert.equal(warScore(['A'],data,{requiredVictoryTowns:34},false).needed,null)
 assert.equal(warScore(['A','A'],data,{requiredVictoryTowns:34}).needed,32)
})
test('opacity accepts zero and saved values, limits invalid input and keeps the previous visual default',()=>{
 assert.deepEqual([null,'','  ','bad',undefined,'0','24','100',101,-1].map(factionOpacity),[47,47,47,47,47,0,24,100,100,0])
})
