import test from 'node:test'
import assert from 'node:assert/strict'
import {toWorld,fromWorld,mapDistance,advanceRuler,moveRulerPoint,pointInScene} from '../map-tools.mjs'
import {overviewRegions} from '../map-overview.mjs'

test('the same point and distance agree across the regional and world maps',()=>{
 const c=overviewRegions.DeadLandsHex,p={x:.41,y:.67}
 const q=fromWorld(toWorld(p,c),c)
 assert.ok(Math.abs(q.x-p.x)<1e-10)
 assert.ok(Math.abs(q.y-p.y)<1e-10)
 assert.ok(Math.abs(mapDistance(toWorld({x:0,y:.5},c),toWorld({x:1,y:.5},c))-2184)<1e-8)
 assert.ok(Math.abs(mapDistance(toWorld({x:.5,y:0},c),toWorld({x:.5,y:1},c))-1890)<1e-8)
 assert.ok(mapDistance(toWorld(p,c),toWorld(p,overviewRegions.GreatMarchHex))>1000)
})
test('ruler ignores invalid clicks, accepts two anchors, then starts a new reading',()=>{
 const a={x:.2,y:.4},b={x:.3,y:.1},c={x:.8,y:.99}
 assert.deepEqual(advanceRuler([],a),[a])
 assert.deepEqual(advanceRuler([a],b),[a,b])
 assert.deepEqual(advanceRuler([a,b],{x:NaN,y:0}),[a,b])
 assert.deepEqual(advanceRuler([a,b],c),[c])
})

test('drag updates one anchor without resetting the other',()=>{
 const a={x:.2,y:.4},b={x:.3,y:.1},c={x:.5,y:.6}
 assert.deepEqual(moveRulerPoint([a,b],0,c),[c,b])
 assert.deepEqual(moveRulerPoint([a,b],1,c),[a,c])
 assert.deepEqual(moveRulerPoint([a,b],2,c),[a,b])
 assert.deepEqual(moveRulerPoint([a,b],1,{x:1.9,y:.4}),[a,b])
 const view={left:0,top:0,right:400,bottom:400}
 const scene={left:-100,top:-200,width:800,height:800}
 assert.deepEqual(pointInScene(100,200,scene,view),{x:.25,y:.5})
 assert.deepEqual(pointInScene(800,-5,scene,view),{x:.625,y:.25})
})
