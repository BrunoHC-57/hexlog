import test from 'node:test'
import assert from 'node:assert/strict'
import {clampCamera,zoomCamera,mapCoordinates} from '../map-viewport.mjs'
const start={scale:1,x:0,y:0}
test('zoom retains the point under the cursor',()=>{
 const width=700,height=600,anchor={x:390,y:315}
 const zoomed=zoomCamera(start,3,anchor,width,height)
 const old=mapCoordinates(start,anchor,width,height)
 const next=mapCoordinates(zoomed,anchor,width,height)
 assert.deepEqual(next,old)
 assert.deepEqual(zoomCamera(zoomed,1,anchor,width,height),start)
})
test('pan is clamped, zoom has limits, and pin placement uses normalized map coordinates',()=>{
 assert.deepEqual(clampCamera({scale:3,x:999,y:-9999},600,500),{scale:3,x:0,y:-1000})
 assert.equal(zoomCamera(start,20,{x:300,y:250},600,500).scale,6)
 const cam={scale:2,x:-200,y:-100}
 assert.deepEqual(mapCoordinates(cam,{x:400,y:400},600,500),{x:.5,y:.5})
 assert.deepEqual(mapCoordinates(cam,{x:-500,y:3000},600,500),{x:0,y:1})
})

test('arrastrar con el botón central mueve el mapa sin guardar una chincheta',async()=>{
 const {mountMapViewport}=await import('../map-viewport.mjs')
 const handlers={}
 const viewport={
  clientWidth:600,clientHeight:500,clientLeft:0,clientTop:0,
  getBoundingClientRect:()=>({left:0,top:0}),
  addEventListener:(name,fn)=>handlers[name]=fn,
  classList:{add(){},remove(){}},
  setPointerCapture(){},
 }
 const scene={style:{setProperty(){}}}, placed=[]
 let last
 const move=(name,button,clientX,clientY)=>handlers[name]({pointerId:1,button,clientX,clientY,target:{closest:()=>false},preventDefault(){}})
 const view=mountMapViewport(viewport,scene,{onCamera:cam=>last=cam,onPosition:point=>placed.push(point)})
 view.zoom(2)
 assert.deepEqual(last,{scale:2,x:-300,y:-250})
 move('pointerdown',1,200,200)
 move('pointermove',1,260,230)
 move('pointerup',1,260,230)
 assert.deepEqual(last,{scale:2,x:-240,y:-220})
 assert.deepEqual(placed,[])
 move('pointerdown',0,360,280)
 move('pointerup',0,360,280)
 move('click',0,360,280)
 assert.deepEqual(placed,[{x:.5,y:.5}])
})

test('all 53 official region images and matching overview points are shipped',async()=>{
 const {readFileSync}=await import('node:fs')
 const {terrainRegions,terrainForRegion}=await import('../map-terrain.mjs')
 const {overviewRegions}=await import('../map-overview.mjs')
 assert.equal(terrainRegions.length,53)
 assert.deepEqual(Object.keys(overviewRegions),terrainRegions)
 for(const region of terrainRegions){
  const {x,y}=overviewRegions[region]
  assert.ok(x>0&&x<1&&y>0&&y<1,region)
  const data=readFileSync(new URL('../'+terrainForRegion(region).slice(2),import.meta.url))
  assert.equal(data.toString('ascii',8,12),'WEBP',region)
 }
 assert.equal(terrainForRegion('../private'),null)
})

function touchFixture(){
 const handlers={},positions=[],captures=[]
 const button={closest:tag=>tag==='button'?button:null}
 const blank={closest:()=>null}
 const viewport={
  clientWidth:360,clientHeight:320,clientLeft:0,clientTop:0,
  getBoundingClientRect:()=>({left:0,top:0}),
  addEventListener:(name,fn,opts)=>handlers[name]={fn,opts},
  classList:{add(){},remove(){}},
  setPointerCapture:id=>captures.push(id),
 }
 const style={setProperty(name,value){style[name]=value}}, scene={style}
 const dispatch=(type,id,x,y,target=blank)=>{
  const event={type,pointerType:'touch',pointerId:id,button:0,detail:1,clientX:x,clientY:y,target,
    preventDefault(){event.cancelled=true},stopImmediatePropagation(){event.stopped=true}}
  handlers[type].fn(event)
  return event
 }
 return {viewport,scene,button,dispatch,positions,captures,handlers}
}

test('a finger drags continuously even starting on a map button; release cannot open it or drop a pin',async()=>{
 const {mountMapViewport}=await import('../map-viewport.mjs')
 const f=touchFixture()
 let camera,scales=0
 const view=mountMapViewport(f.viewport,f.scene,{onCamera:cam=>camera=cam,onScale:()=>scales++,onPosition:p=>f.positions.push(p)})
 assert.equal(f.scene.style['--hx-touch-marker-size'],'15px')
 view.zoom(2)
 assert.equal(f.scene.style['--hx-touch-marker-size'],'20px')
 f.dispatch('pointerdown',7,100,100,f.button)
 f.dispatch('pointermove',7,103,101,f.button)
 assert.deepEqual(f.captures,[])
 f.dispatch('pointermove',7,150,130,f.button)
 f.dispatch('lostpointercapture',7,150,130,f.button)
 f.dispatch('pointermove',7,190,160,f.button)
 assert.deepEqual(f.captures,[7])
 assert.deepEqual(camera,{scale:2,x:-90,y:-100})
 assert.equal(scales,2)
 f.dispatch('pointerup',7,190,160,f.viewport)
 assert.equal(f.handlers.click.opts,true)
 assert.equal(f.dispatch('click',7,190,160,f.button).stopped,true)
 assert.deepEqual(f.positions,[])
 f.dispatch('pointerdown',8,130,130,f.button)
 f.dispatch('pointerup',8,130,130,f.button)
 assert.equal(f.dispatch('click',8,130,130,f.button).cancelled,undefined)
 f.dispatch('pointerdown',9,270,220)
 f.dispatch('pointerup',9,270,220)
 f.dispatch('click',9,270,220)
 assert.deepEqual(f.positions,[{x:.5,y:.5}])
})

test('pinch centres on the two fingers and continues panning after lifting one',async()=>{
 const {mountMapViewport}=await import('../map-viewport.mjs')
 const f=touchFixture()
 let camera
 mountMapViewport(f.viewport,f.scene,{onCamera:cam=>camera=cam,onPosition:p=>f.positions.push(p)})
 f.dispatch('pointerdown',1,130,160,f.button)
 f.dispatch('pointerdown',2,230,160,f.button)
 f.dispatch('pointermove',2,330,160,f.viewport)
 assert.deepEqual(camera,{scale:2,x:-130,y:-160})
 f.dispatch('pointerup',2,330,160,f.viewport)
 f.dispatch('pointermove',1,150,170,f.viewport)
 assert.deepEqual(camera,{scale:2,x:-110,y:-150})
 f.dispatch('pointercancel',1,150,170,f.viewport)
 assert.equal(f.dispatch('click',1,150,170).stopped,true)
 assert.deepEqual(f.positions,[])
})

test('atlas renders whole-hex targets and small-marker help only for touch devices',async()=>{
 const {readFileSync}=await import('node:fs')
 const html=readFileSync(new URL('../extras.mjs',import.meta.url),'utf8')
 assert.match(html,/\.hx-map-touch-help,\.hx-extras \.hx-map-region-touch \{display:none\}/)
 assert.match(html,/@media \(hover:none\) and \(pointer:coarse\)/)
 assert.match(html,/clip-path:polygon\(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%\)/)
 assert.match(html,/--hx-touch-marker-size/)
})
