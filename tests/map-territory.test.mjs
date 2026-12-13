import test from 'node:test'
import assert from 'node:assert/strict'
import {territoryZones,refreshInterval,canRefreshWorld,usableMapPayload,opacityValues} from '../map-territory.mjs'
const town=(text,x,y,mapMarkerType='Major')=>({text,x,y,mapMarkerType})
const base=(x,y,teamId,iconType=56)=>({x,y,teamId,iconType})
function area(points){
 return Math.abs(points.reduce((sum,p,i)=>{const q=points[(i+1)%points.length];return sum+p.x*q.y-q.x*p.y},0)/2)
}
test('Voronoi cells tile the entire hex and use distance in map metres, not square coordinates',()=>{
 const zones=territoryZones([town('Este',.7,.3),town('Oeste',.3,.7),town('Norte',.4,.15)],{mapItems:[]})
 assert.equal(zones.length,3)
 assert.ok(Math.abs(zones.reduce((s,z)=>s+area(z.points),0)-.75)<1e-8)
 assert.ok(zones.every(z=>z.points.every(p=>p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1)))
})
test('real base type controls the zone; explicit neutral and missing control are different',()=>{
 const sites=[town('Primero',.30,.3),town('Segundo',.65,.3),town('Tercero',.30,.7),town('Cuarto',.65,.7),town('Curva',.5,.4,'Minor')]
 const raw=[base(.31,.31,'COLONIALS'),base(.64,.29,'WARDENS',45),base(.31,.71,'NONE',58),base(.66,.72,'COLONIAL',52)]
 assert.deepEqual(territoryZones(sites,{mapItems:raw}).map(z=>[z.name,z.team]),[
 ['Primero','colonial'],['Segundo','warden'],['Tercero','neutral'],['Cuarto','unknown']])
 const changed=raw.map((m,i)=>i===0?{...m,teamId:'WARDENS'}:m)
 assert.equal(territoryZones(sites,{mapItems:changed})[0].team,'warden')
})
test('ambiguous and unavailable ownership stay unknown; polling only runs while visible',()=>{
 const sites=[town('A',.25,.5),town('B',.75,.5)]
 assert.deepEqual(territoryZones(sites,null).map(z=>z.team),['unknown','unknown'])
 assert.deepEqual(territoryZones(sites,{mapItems:[base(.5,.5,'NONE')]}).map(z=>z.team),['unknown','unknown'])
 assert.deepEqual(territoryZones(sites,{mapItems:[base(.25,.5,'COLONIAL'),base(.26,.5,'WARDENS')]}).map(z=>z.team),['unknown','unknown'])
 assert.equal(refreshInterval,60000)
 assert.equal(canRefreshWorld(true,true),true)
 assert.equal(canRefreshWorld(true,false),false)
 assert.equal(canRefreshWorld(false,true),false)
})
test('malformed regional payloads cannot replace cached colours or names',()=>{
 assert.equal(usableMapPayload('/maps/ClahstraHex/static',{error:'temporary'}),false)
 assert.equal(usableMapPayload('/maps/ClahstraHex/dynamic/public',{mapItems:null}),false)
 assert.equal(usableMapPayload('/maps/ClahstraHex/static',{mapTextItems:[]}),true)
 assert.equal(usableMapPayload('/maps/ClahstraHex/dynamic/public',{mapItems:[]}),true)
 assert.equal(usableMapPayload('/maps',[]),false)
 assert.equal(usableMapPayload('/maps',['ClahstraHex']),true)
})
test('numeric outline opacity stays between zero and one and fades with the faction fill',()=>{
 assert.deepEqual(opacityValues(0),{fill:0,outline:0})
 assert.equal(opacityValues(30).fill,.3)
 assert.ok(Math.abs(opacityValues(30).outline-.645)<1e-10)
 assert.deepEqual(opacityValues(100),{fill:1,outline:1})
})
