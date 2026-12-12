export const minMapZoom = 1
export const maxMapZoom = 6
const clamp = (n,min,max) => Math.min(max,Math.max(min,n))

export function clampCamera(camera, width, height) {
  const scale = clamp(camera.scale,minMapZoom,maxMapZoom)
  return {scale,x:clamp(camera.x,width*(1-scale),0),y:clamp(camera.y,height*(1-scale),0)}
}

export function zoomCamera(camera, nextScale, point, width, height) {
  const scale = clamp(nextScale,minMapZoom,maxMapZoom)
  const ratio = scale / camera.scale
  return clampCamera({scale,x:point.x-(point.x-camera.x)*ratio,y:point.y-(point.y-camera.y)*ratio},width,height)
}

const midpoint=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2})
const spacing=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y)
export function pinchMapCamera(camera, from, to, width, height){
  const origin=midpoint(...from),centre=midpoint(...to)
  const scale=clamp(camera.scale*spacing(...to)/Math.max(1,spacing(...from)),minMapZoom,maxMapZoom)
  const ratio=scale/camera.scale
  return clampCamera({scale,x:centre.x-(origin.x-camera.x)*ratio,y:centre.y-(origin.y-camera.y)*ratio},width,height)
}
export function mapCoordinates(camera, point, width, height) {
  return {x:clamp((point.x-camera.x)/(width*camera.scale),0,1),y:clamp((point.y-camera.y)/(height*camera.scale),0,1)}
}

export function mountMapViewport(viewport, scene, {camera:initial, onCamera, onPosition, onScale, pickingPoint}) {
  let camera = initial || {scale:1,x:0,y:0}
  let drag = null
  let suppressClick = false
  let lastScaleKey = ''
  const fingers = new Map()
  let touch = null
  let priorWidth = viewport.clientWidth
  let priorHeight = viewport.clientHeight
  const size = () => [viewport.clientWidth,viewport.clientHeight]
  const local = event => {
    const rect=viewport.getBoundingClientRect()
    return {x:event.clientX-rect.left-viewport.clientLeft,y:event.clientY-rect.top-viewport.clientTop}
  }
  const paint = () => {
    const [w,h]=size()
    camera=clampCamera(camera,w,h)
    scene.style.transform = "translate("+camera.x+"px,"+camera.y+"px) scale("+camera.scale+")"
    onCamera?.(camera)
    const key=camera.scale+':'+w+':'+h
    if(key!==lastScaleKey){
      lastScaleKey=key
      scene.style.setProperty('--pin-scale',String(1/camera.scale))
      scene.style.setProperty('--hx-touch-marker-size',Math.min(27,15+(camera.scale-1)*5)+'px')
      onScale?.(camera.scale)
    }
  }
  const zoom = (factor, point) => {
    const [w,h]=size()
    if(!w||!h)return
    camera=zoomCamera(camera,camera.scale*factor,point||{x:w/2,y:h/2},w,h)
    paint()
  }
  const pan = (x,y) => { camera={...camera,x:camera.x+x,y:camera.y+y};paint() }
  viewport.addEventListener('wheel',event=>{
    if(event.ctrlKey||!event.deltaY)return
    event.preventDefault()
    zoom(event.deltaY<0?1.18:1/1.18,local(event))
  },{passive:false})
  const captureTouch=id=>{
    try{viewport.setPointerCapture?.(id)}catch{}
  }
  const touchBaseline=(moved=false)=>{
    const entries=[...fingers.entries()].slice(0,2)
    touch=entries.length?{origin:camera,entries,moved}:null
  }
  viewport.addEventListener('pointerdown',event=>{
    if(event.pointerType==='touch'){
      if(!fingers.size)suppressClick=false
      if(fingers.size>=2)return
      fingers.set(event.pointerId,local(event))
      touchBaseline(fingers.size===2)
      if(fingers.size===2){
        suppressClick=true
        for(const id of fingers.keys())captureTouch(id)
      }
      return
    }
    suppressClick=false
    if(drag||!(event.button===1||(event.button===0&&!event.target.closest('button'))))return
    if(event.button===1)event.preventDefault()
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,origin:camera,moved:false}
  })
  viewport.addEventListener('pointermove',event=>{
    if(event.pointerType==='touch'){
      if(!touch||!fingers.has(event.pointerId))return
      const next=local(event)
      fingers.set(event.pointerId,next)
      const [w,h]=size()
      if(touch.entries.length===2){
        const from=touch.entries.map(([,p])=>p)
        const to=touch.entries.map(([id])=>fingers.get(id))
        camera=pinchMapCamera(touch.origin,from,to,w,h)
        paint()
        return
      }
      const [,start]=touch.entries[0]
      const dx=next.x-start.x,dy=next.y-start.y
      if(!touch.moved&&Math.hypot(dx,dy)<5)return
      if(!touch.moved)captureTouch(event.pointerId)
      touch.moved=true
      suppressClick=true
      viewport.classList.add('hx-map-dragging')
      camera={...touch.origin,x:touch.origin.x+dx,y:touch.origin.y+dy}
      paint()
      return
    }
    if(!drag||drag.id!==event.pointerId)return
    const dx=event.clientX-drag.x,dy=event.clientY-drag.y
    if(!drag.moved && Math.hypot(dx,dy)<5)return
    if(!drag.moved)viewport.setPointerCapture?.(event.pointerId)
    drag.moved=true
    viewport.classList.add('hx-map-dragging')
    camera={...drag.origin,x:drag.origin.x+dx,y:drag.origin.y+dy}
    paint()
  })
  const stop = event => {
    if(event.pointerType==='touch'){
      if(!fingers.has(event.pointerId))return
      // Transferring implicit capture from a child button bubbles this event.
      if(event.type==='lostpointercapture'&&event.target!==viewport)return
      fingers.delete(event.pointerId)
      suppressClick ||= Boolean(touch?.moved)||event.type!=='pointerup'
      touchBaseline(suppressClick)
      if(!touch)viewport.classList.remove('hx-map-dragging')
      return
    }
    if(!drag||drag.id!==event.pointerId)return
    suppressClick=drag.moved
    drag=null
    viewport.classList.remove('hx-map-dragging')
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])viewport.addEventListener(name,stop)
  viewport.addEventListener('pointerleave',event=>{if(event.pointerType!=='touch'&&!drag?.moved)stop(event)})
  viewport.addEventListener('auxclick',event=>{if(event.button===1)event.preventDefault()})
  viewport.addEventListener('click',event=>{
    if(suppressClick&&event.detail!==0){
      event.preventDefault()
      event.stopImmediatePropagation?.()
      return
    }
    if(event.button!==0||event.target.closest('.hx-ruler-handle'))return
    if(pickingPoint?.()){
      event.preventDefault()
      event.stopImmediatePropagation?.()
      const [w,h]=size()
      if(w&&h)onPosition?.(mapCoordinates(camera,event.detail===0?{x:w/2,y:h/2}:local(event),w,h))
      return
    }
    if(event.target.closest('button'))return
    const [w,h]=size()
    if(w&&h)onPosition?.(mapCoordinates(camera,local(event),w,h))
  },true)
  viewport.addEventListener('keydown',event=>{
    if(event.target!==viewport)return
    if(event.key==='Enter'&&pickingPoint?.()){
      const [w,h]=size()
      if(w&&h)onPosition?.(mapCoordinates(camera,{x:w/2,y:h/2},w,h))
    }else if(event.key==='+'||event.key==='=')zoom(1.35)
    else if(event.key==='-')zoom(1/1.35)
    else if(event.key==='Home'){camera={scale:1,x:0,y:0};paint()}
    else if(event.key==='ArrowLeft')pan(55,0)
    else if(event.key==='ArrowRight')pan(-55,0)
    else if(event.key==='ArrowUp')pan(0,55)
    else if(event.key==='ArrowDown')pan(0,-55)
    else return
    event.preventDefault()
  })
  if(typeof ResizeObserver==='function'){
    const observer=new ResizeObserver(()=>{
      if(!viewport.isConnected){observer.disconnect();return}
      const [w,h]=size()
      if(w&&h&&priorWidth&&priorHeight)camera={...camera,x:camera.x*w/priorWidth,y:camera.y*h/priorHeight}
      if(w&&h){priorWidth=w;priorHeight=h;paint()}
    })
    observer.observe(viewport)
  }
  paint()
  return {zoom,reset:()=>{camera={scale:1,x:0,y:0};paint()},center:(point,minZoom=2.25)=>{
    const [w,h]=size()
    const scale=Math.max(camera.scale,minZoom)
    camera={scale,x:w/2-point.x*w*scale,y:h/2-point.y*h*scale}
    paint()
  }}
}
