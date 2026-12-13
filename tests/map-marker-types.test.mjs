import {test} from 'node:test'
import assert from 'node:assert/strict'
import {normalizeMarkers,markerFactionStyle,markerArtworkFaction} from '../extras.mjs'
import {mapMarkerTypes,mapRanges,pinTypes,pinTypeKey,pinRange,ringSize,overviewProjection} from '../map-marker-types.mjs'
import {initial,validate} from '../state.mjs'
import {overviewRegions} from '../map-overview.mjs'

test('town levels use dedicated art and public range appears only when the supported point is present',()=>{
 const points=normalizeMarkers({mapItems:[56,57,58,33,52,88,53,59,90,97].map(iconType=>({iconType,x:.4,y:.3,teamId:'COLONIALS'}))})
 assert.deepEqual(points.slice(0,3).map(p=>p.icon),['town-hall','town-hall','town-hall'])
 assert.deepEqual(points.slice(3).map(p=>[p.icon,p.rangeKey]),[
 ['storage-depot',undefined],['seaport',undefined],['aircraft-depot',undefined],
 ['coastal-gun','coastal'],['structure-storm-cannon','storm']])
 assert.ok(points.every(p=>p.team==='Colonial'))
 assert.ok(mapMarkerTypes[35].secondary)
})
test('pins retain five explicit types, distinguish manual radii, and are compatible with earlier saves',()=>{
 assert.equal(Object.keys(pinTypes).length,5)
 const pins=[{id:'p1',x:.4,y:.3},{id:'p2',x:.6,y:.7,type:'enemy',structure:'sc3'},{id:'p3',type:'scout',radius:300}]
 assert.deepEqual(validate({...initial(),pins}).pins,pins)
 assert.equal(pinTypeKey(pins[0]),'legacy')
 assert.equal(pinRange(pins[0]),null)
 assert.equal(pinRange(pins[1]).kind,'targeted')
 assert.equal(pinRange(pins[2]).max,300)
 assert.equal(pinRange({radius:-1}),null)
 assert.equal(pinRange({radius:'250'}),null)
 assert.equal(mapRanges.coastal.min,150)
})
test('ring diameters use game metres consistently in regional and global views',()=>{
 const regional=ringSize(200)
 assert.equal(regional.width,40000/2184)
 assert.equal(regional.height,40000/1890)
 const {point,extent}=overviewProjection({x:.5,y:.5},overviewRegions.DeadLandsHex)
 assert.deepEqual(point,overviewRegions.DeadLandsHex)
 assert.ok(extent.width>20000&&extent.height>13000)
 assert.ok(ringSize(200,extent).width<regional.width)
})

test('unassigned buildings get a distinct style without mislabeling normal resources or factions',()=>{
 const points=normalizeMarkers({mapItems:[
  {iconType:52,teamId:'NONE'},{iconType:89},{iconType:38,teamId:'NONE'},
  {iconType:56,teamId:'COLONIALS'},{iconType:52,teamId:'WARDENS'},
 ].map(p=>({...p,x:.4,y:.3}))})
 assert.deepEqual(points.map(markerFactionStyle),['unassigned','unassigned',null,'colonial','warden'])
 assert.equal(points[0].team,'Sin facción indicada')
})

test('both runway tiers use their actual marker owner, while resource icons keep resource colours',()=>{
 const points=normalizeMarkers({mapItems:[91,92,91,92,20].map((iconType,i)=>({
  iconType,x:.6,y:.4,teamId:['WARDENS','COLONIALS','NONE',undefined,'WARDENS'][i]
 }))})
 assert.ok(points.slice(0,4).every(p=>p.runway))
 assert.deepEqual(points.map(markerArtworkFaction),['warden','colonial','unassigned','unassigned',null])
})
