// War API has no capital field. Use names of Town Bases flagged IsVictoryBase.
const townBases=new Set([56,57,58])
const valid=p=>Number.isFinite(p?.x)&&p.x>=0&&p.x<=1&&Number.isFinite(p?.y)&&p.y>=0&&p.y<=1
const maxDistance=.06**2
const distance=(a,b)=>(a.x-b.x)**2+((a.y-b.y)*1890/2184)**2
export function namedTownBases(towns,dynamic){
  const found=new Map()
  for(const p of (Array.isArray(dynamic?.mapItems)?dynamic.mapItems:[])){
    if(!townBases.has(p?.iconType)||!valid(p))continue
    let best=null, nearest=Infinity, second=Infinity
    for(const t of towns){
      if(!valid(t)||t.mapMarkerType!=='Major'||typeof t.text!=='string'||!t.text.trim())continue
      const d=distance(t,p)
      if(d<nearest){second=nearest;nearest=d;best=t}
      else if(d<second)second=d
    }
    if(!best||nearest>maxDistance||second-nearest<1e-10)continue
    const id=best.x.toFixed(7)+':'+best.y.toFixed(7)
    found.set(id,{...best,victory: Boolean((p.flags&1)||found.get(id)?.victory)})
  }
  return [...found.values()].sort((a,b)=>Number(b.victory)-Number(a.victory)||a.text.localeCompare(b.text))
}
export function labelsThatFit(boxes,padding=6,bounds=null){
  const accepted=[]
  return boxes.map(box=>{
    if(bounds&&(box.left<bounds.left+2||box.top<bounds.top+2||box.right>bounds.right-2||box.bottom>bounds.bottom-2))return false
    if(box.width<=0||box.height<=0||accepted.some(b=>!(box.right+padding<b.left||b.right+padding<box.left||box.bottom+padding<b.top||b.bottom+padding<box.top)))return false
    accepted.push(box)
    return true
  })
}
