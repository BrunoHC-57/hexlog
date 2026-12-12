const official = new Set([
  8,11,12,17,18,19,20,21,23,28,32,33,34,35,37,38,39,40,45,51,52,53,56,57,58,59,60,61,75,83,84,88,89,90,91,92,
])
export const mapIconAttribution=Object.freeze({
  text:'Iconos de mapa © Siege Camp / Clapfoot; convertidos a PNG y coloreados en HEXLOG',
  source:'https://github.com/clapfoot/warapi/tree/f13e3bf28c105842e4890363b1196cd1e5569c2f/Images/MapIcons',
  license:'https://creativecommons.org/licenses/by-nc/4.0/',
  licenseName:'CC BY-NC 4.0',
})
export const mapIconPath=id=>official.has(id)?'./map-icons/'+id+'.png':null
const colorResources=new Set([20,21,23,32,38,40,61])
export const mapDisplayIconPath=id=>colorResources.has(id)?'./map-icons/'+id+'-color.png':mapIconPath(id)
