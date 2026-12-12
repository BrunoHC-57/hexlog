import {overviewProjection,regionMetres} from './map-marker-types.mjs?v=0.1.83'

// World coordinates use the exact same projection as the existing map pins and range rings.
const worldExtent=overviewProjection({x:.5,y:.5},{x:.5,y:.5}).extent
const ratio={x:regionMetres.width/worldExtent.width,y:regionMetres.height/worldExtent.height}
const positionOk=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1
export const toWorld=(p,regionCentre)=>regionCentre?overviewProjection(p,regionCentre).point:{x:p.x,y:p.y}
export const fromWorld=(p,regionCentre)=>regionCentre
 ? {x:.5+(p.x-regionCentre.x)/ratio.x,y:.5+(p.y-regionCentre.y)/ratio.y}
 : {x:p.x,y:p.y}
export const mapDistance=(a,b)=>Math.hypot((b.x-a.x)*worldExtent.width,(b.y-a.y)*worldExtent.height)
export const advanceRuler=(points,p)=>!positionOk(p)?points:points.length===1?[points[0],p]:[p]

export function moveRulerPoint(points,index,point){
 if(!positionOk(point)||!Number.isInteger(index)||index<0||index>=points.length)return points
 return points.map((old,i)=>i===index?point:old)
}

const limit=(n,min,max)=>Math.min(max,Math.max(min,n))
export const pointInScene=(x,y,scene,view)=>({
 x:limit((limit(x,view.left,view.right)-scene.left)/scene.width,0,1),
 y:limit((limit(y,view.top,view.bottom)-scene.top)/scene.height,0,1),
})
