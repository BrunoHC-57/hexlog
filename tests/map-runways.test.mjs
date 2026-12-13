import test from 'node:test'
import assert from 'node:assert/strict'
import {normalizeMarkers} from '../extras.mjs'
import {runwayAxis,approachPaths} from '../map-runways.mjs'

test('mines and fields have distinguishable markers for each resource; both runway tiers use runway art',()=>{
 const points=normalizeMarkers({mapItems:[20,38,21,40,23,32,91,92].map(iconType=>({iconType,x:.4,y:.3}))})
 assert.deepEqual(points.map(p=>p.icon),['chatarra','extractor-salvage','componentes','extractor-components','azufre','extractor-sulfur','runway','runway'])
 assert.ok(points.slice(0,6).every(p=>!p.runway))
 assert.ok(points.slice(6).every(p=>p.runway))
})
test('runway axes match points and never assume the same heading from a runway icon',()=>{
 const t=runwayAxis('TerminusHex',{x:658/1024,y:527/888})
 const d=runwayAxis('DeadLandsHex',{x:559/1024,y:566/888})
 assert.equal(t.a.x,t.b.x)
 assert.equal(d.a.y,d.b.y)
 assert.equal(runwayAxis('TerminusHex',{x:.1,y:.3}),null)
 const relocated=runwayAxis('KingsCageHex',{x:349/1024,y:732/888})
 assert.ok(relocated.b.x>relocated.a.x&&relocated.b.y>relocated.a.y)
 assert.equal(runwayAxis('KingsCageHex',{x:.1,y:.3}),null)
 assert.equal(runwayAxis('TerminusHex',{x:null,y:.3}),null)
})
test('visual approach paths point inwards from opposite sides and broaden away from thresholds',()=>{
 const axis={a:{x:200,y:300},b:{x:270,y:300}}
 const [left,right]=approachPaths(axis)
 assert.ok(left.guide[0][0]<left.guide[1][0]&&left.guide[1][0]<axis.a.x)
 assert.ok(right.guide[0][0]>right.guide[1][0]&&right.guide[1][0]>axis.b.x)
 assert.ok(Math.abs(left.points[1][1]-left.points[2][1])>Math.abs(left.points[0][1]-left.points[3][1]))
 assert.deepEqual(approachPaths(null),[])
 assert.deepEqual(approachPaths({a:axis.a,b:axis.a}),[])
})
