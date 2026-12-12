// Reconstructs Foxhole's regional Voronoi zones from official Major sites.
// Reference: https://www.foxholegame.com/post/devblog-73
// https://clapfoot.github.io/warapi/#map-data-schema
const hex = [
  {x:.25,y:0},{x:.75,y:0},{x:1,y:.5},
  {x:.75,y:1},{x:.25,y:1},{x:0,y:.5},
]
const majorLimit=200
const width=2184, height=1890
const sx=1,sy=(height/width)**2
const epsilon=1e-10
const zoneBases=new Set([45,46,47,56,57,58])
const validPoint = p=>Number.isFinite(p?.x)&&p.x>=0&&p.x<=1&&Number.isFinite(p?.y)&&p.y>=0&&p.y<=1
const distance=(a,b)=>sx*(a.x-b.x)**2+sy*(a.y-b.y)**2
export const refreshInterval = 60_000
export const territoryTeams = Object.freeze({
  colonial:'Colonial',warden:'Warden',neutral:'Neutral',unknown:'Sin datos',
})
const owner = team => team==='COLONIAL'||team==='COLONIALS'?'colonial':team==='WARDEN'||team==='WARDENS'?'warden':team==='NONE'?'neutral':'unknown'
function cut(poly,a,b){
  const nx=(b.x-a.x)*sx,ny=(b.y-a.y)*sy
  const mx=(a.x+b.x)/2,my=(a.y+b.y)/2
  const offset=p=>(p.x-mx)*nx+(p.y-my)*ny
  const next=[]
  for(let i=0;i<poly.length;i++){
    const p=poly[i],q=poly[(i+1)%poly.length],d=offset(p),e=offset(q)
    if(d<=epsilon)next.push(p)
    if((d<-epsilon&&e>epsilon)||(d>epsilon&&e<-epsilon)){
      const t=d/(d-e)
      next.push({x:p.x+t*(q.x-p.x),y:p.y+t*(q.y-p.y)})
    }
  }
  return next
}
export function territoryZones(labels,dynamic) {
  const unique=new Map()
  for(const p of (Array.isArray(labels)?labels:[])){
    if(p?.mapMarkerType!=='Major'||typeof p.text!=='string'||!p.text.trim()||!validPoint(p))continue
    unique.set(p.x.toFixed(7)+':'+p.y.toFixed(7),{x:p.x,y:p.y,name:p.text})
    if(unique.size>=majorLimit)break
  }
  const sites=[...unique.values()]
  if(!sites.length)return []
  const owners=sites.map(()=>new Set())
  for(const b of (Array.isArray(dynamic?.mapItems)?dynamic.mapItems:[])){
    if(!zoneBases.has(b?.iconType)||!validPoint(b))continue
    let best=-1,near=Infinity,second=Infinity
    for(const [i,s] of sites.entries()){
      const d=distance(s,b)
      if(d<near){second=near;near=d;best=i}
      else if(d<second)second=d
    }
    // A public base is assigned only to its containing cell. Ambiguous ties
    // and conflicts never copy a neighbouring faction into a cell.
    if(best>=0&&second-near>epsilon)owners[best].add(owner(b.teamId))
  }
  return sites.map((site,i)=>({
    ...site,team:owners[i].size===1?[...owners[i]][0]:'unknown',
    points:sites.reduce((poly,other)=>other===site||poly.length<3?poly:cut(poly,site,other),hex),
  })).filter(z=>z.points.length>=3)
}
export function canRefreshWorld(isConnected,isVisible){return isConnected&&isVisible}

export function usableMapPayload(path,data){
  if(path==='/maps')return Array.isArray(data)&&data.length>0
  if(path.startsWith('/maps/')&&path.endsWith('/static'))return Array.isArray(data?.mapTextItems)
  if(path.startsWith('/maps/')&&path.endsWith('/dynamic/public'))return Array.isArray(data?.mapItems)
  return true
}
export function opacityValues(value) {
  const fill=Math.min(1,Math.max(0,Number(value)/100||0))
  return {fill,outline:Math.min(1,fill*2.15)}
}
