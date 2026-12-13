import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {mapIconPath,mapIconAttribution,mapDisplayIconPath} from '../map-icon-art.mjs'
import {normalizeMarkers} from '../extras.mjs'

test('official map art is local, documented and cached offline for each marker',()=>{
 const dist = new URL('../',import.meta.url)
 const dir = new URL('map-icons/',dist)
 const manifest = JSON.parse(readFileSync(new URL('sources.json',dir)))
 const sw = readFileSync(new URL('sw.js',dist),'utf8')
 const files=readdirSync(dir).filter(name=>/^\d+\.png$/.test(name))
 assert.equal(files.length,36)
 assert.equal(Object.keys(manifest).length,files.length)
 for(const name of files){
   const id=Number(name.split('.')[0])
   const url=mapIconPath(id)
   assert.equal(url,'./map-icons/'+name)
   assert.match(manifest[name],/^MapIcon.+\.tga$/i)
   assert.equal(readFileSync(new URL(url,dist)).subarray(1,4).toString(),'PNG')
   assert.ok(sw.includes(`'${url}'`))
 }
 assert.match(mapIconAttribution.source,/clapfoot\/warapi\/tree\/.+\/Images\/MapIcons$/)
 assert.equal(mapIconAttribution.licenseName,'CC BY-NC 4.0')
})
test('new map art preserves original marker identity, owner labels and unsupported asset fallback',()=>{
 const rows=normalizeMarkers({mapItems:[56,57,58,62,20,38,88,89].map(iconType=>({iconType,x:.4,y:.3,teamId:'WARDENS'}))})
 assert.deepEqual(rows.slice(0,3).map(p=>mapIconPath(p.iconType)),['./map-icons/56.png','./map-icons/57.png','./map-icons/58.png'])
 assert.equal(mapIconPath(rows[3].iconType),null)
 assert.equal(rows[3].icon,'petrol')
 assert.notEqual(mapIconPath(rows[4].iconType),mapIconPath(rows[5].iconType))
 assert.notEqual(mapIconPath(rows[6].iconType),mapIconPath(rows[7].iconType))
 assert.ok(rows.every(r=>r.team==='Warden'))
})

test('colours retain local PNGs only for matching resource fields and mines',()=>{
 const dist=new URL('../',import.meta.url),sw=readFileSync(new URL('sw.js',dist),'utf8')
 for(const id of [20,21,23,32,38,40,61]){
   const uri=mapDisplayIconPath(id)
   assert.equal(uri,`./map-icons/${id}-color.png`)
   assert.ok(sw.includes(`'${uri}'`))
   assert.notDeepEqual(readFileSync(new URL(uri,dist)),readFileSync(new URL(mapIconPath(id),dist)))
 }
 assert.equal(mapDisplayIconPath(59),mapIconPath(59))
 assert.equal(mapDisplayIconPath(62),null)
})
