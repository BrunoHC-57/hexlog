// Approximate runway axes manually digitised on the official pixel terrain, checked against
// War 143 ABLE 91/92 marks. Scarlethold uses the updated visual reference listed below.
// Terrain: https://github.com/clapfoot/warapi/tree/f13e3bf28c105842e4890363b1196cd1e5569c2f/Images/Maps
// Each array is [API marker x, y, near threshold x, y, far threshold x, y] in native image pixels.
const axes=Object.freeze({
  AcrithiaHex:[551, 399, 526, 384, 576, 414],
  AllodsBightHex:[794, 510, 808, 478, 780, 542],
  AshFieldsHex:[686, 403, 669, 374, 703, 431],
  BasinSionnachHex:[628, 524, 593, 523, 663, 525],
  CallahansPassageHex:[710, 452, 686, 425, 733, 478],
  CallumsCapeHex:[694, 314, 681, 282, 707, 346],
  ClahstraHex:[722, 399, 724, 365, 720, 433],
  ClansheadValleyHex:[440, 677, 409, 692, 471, 662],
  DeadLandsHex:[559, 566, 525, 566, 593, 566],
  FishermansRowHex:[329, 567, 295, 566, 363, 568],
  GodcroftsHex:[360, 389, 336, 365, 384, 413],
  HeartlandsHex:[448, 332, 414, 324, 482, 340],
  HowlCountyHex:[382, 307, 383, 273, 381, 341],
  // Scarlethold: https://foxhole.wiki.gg/images/MapKingsCageHex.png (reference only)
  KingsCageHex:[349,732,317,720,381,744],
  KalokaiHex:[637, 539, 618, 510, 656, 568],
  KuuraStrandHex:[242, 387, 255, 356, 228, 419],
  LykosIsleHex:[476, 570, 442, 568, 510, 573],
  MorgensCrossingHex:[670, 359, 669, 324, 671, 394],
  NevishLineHex:[425, 324, 392, 314, 458, 334],
  OarbreakerHex:[362, 578, 360, 544, 364, 612],
  OnyxHex:[760, 350, 749, 318, 771, 382],
  OriginHex:[595, 636, 568, 615, 622, 657],
  PalantineBermHex:[393, 268, 359, 268, 427, 268],
  ReaversPassHex:[785, 614, 761, 638, 809, 590],
  RedRiverHex:[764, 484, 757, 450, 771, 518],
  SpeakingWoodsHex:[304, 604, 284, 575, 324, 633],
  StemaLandingHex:[592, 228, 561, 214, 623, 242],
  StonecradleHex:[695, 232, 667, 212, 723, 252],
  TempestIslandHex:[633, 256, 604, 273, 663, 238],
  TerminusHex:[658, 527, 658, 492, 658, 561],
  TheFingersHex:[480, 685, 446, 688, 514, 682],
  UmbralWildwoodHex:[672, 717, 645, 738, 699, 696],
  ViperPitHex:[645, 432, 612, 424, 678, 440],
})
export const mapRunwayShape = Object.freeze({width:1024,height:888})
export function runwayAxis(region,mark){
 if(!Object.hasOwn(axes,region)||!Number.isFinite(mark?.x)||!Number.isFinite(mark?.y))return null
 const [x,y,ax,ay,bx,by]=axes[region]
 const distance=Math.hypot(mark.x*mapRunwayShape.width-x,mark.y*mapRunwayShape.height-y)
 return distance<=9?{a:{x:ax,y:ay},b:{x:bx,y:by}}:null
}
export function approachPaths(axis){
 if(!axis)return []
 const {a,b}=axis,dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)
 if(!Number.isFinite(len)||len<1)return []
 const ux=dx/len,uy=dy/len,nx=-uy,ny=ux
 // Illustrative extensions, not game-validated distances or a clearance guarantee.
 const xform=(p,d,w)=>[p.x+ux*d+nx*w,p.y+uy*d+ny*w]
 return [[a,-1],[b,1]].map(([p,sign])=>{
  const near=4,far=19,d=78*sign
  return {points:[xform(p,0,-near),xform(p,d,-far),xform(p,d,far),xform(p,0,near)],
    guide:[xform(p,d*.92,0),xform(p,d*.1,0)]}
 })
}
