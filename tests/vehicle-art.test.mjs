import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {fabricationGroups} from '../catalog-groups.mjs'
import {wikiEntityMetadata,wikiEntityIndex} from '../wiki-entity-labels.mjs'
import {catalogPickerLabel} from '../picker-presentation.mjs'
import {specificItemIcon,depotIconSource,depotIconFor,inlineItemName} from '../depot-icons.mjs'
import {portraitSource,vehiclePortraits} from '../vehicle-art.mjs'

const targeted=new Set(['dry-dock','large-tanks','large-aircraft','train-upgrade'])
test('all 38 distinct products in the four vehicle groups resolve in both languages',()=>{
 const found=new Set()
 const previous=globalThis.document
 try{
  for(const lang of ['es','en']){
   globalThis.document={documentElement:{lang}}
   for(const faction of ['colonial','warden'])for(const group of fabricationGroups(faction)){
    if(!targeted.has(group.id))continue
    for(const [id,p] of group.entries){
     const key=wikiEntityMetadata(id,p)?.id
     const icon=vehiclePortraits[key]
     const {canonical,title}=catalogPickerLabel(id,p)
     assert.ok(icon,id)
     assert.equal(specificItemIcon(key),icon)
     assert.equal(depotIconFor(p.name,'unit'),icon)
     assert.equal(depotIconFor(canonical,'unit'),icon)
     assert.ok(inlineItemName(title,canonical).includes(portraitSource(icon)))
     assert.equal(depotIconFor(p.name,'crate','Vehicles'),'caja-grande')
     found.add(key)
    }
   }
  }
 }finally{globalThis.document=previous}
 assert.equal(found.size,38)
 assert.deepEqual([...found].sort(),Object.keys(vehiclePortraits).sort())
})

test('portraits are original local SVG drawings, cached, with no embedded raster images',()=>{
 const cache=readFileSync(new URL('../sw.js',import.meta.url),'utf8')
 const files=readdirSync(new URL('../vehicle-art',import.meta.url))
 assert.equal(files.length,38)
 assert.ok(files.every(f=>f.endsWith('.svg')))
 for(const [id,icon] of Object.entries(vehiclePortraits)){
  assert.equal(wikiEntityIndex[id]?.kind,'vehicle')
  const src=depotIconSource(icon)
  assert.ok(src.startsWith('./vehicle-art/'))
  assert.ok(cache.includes(`'${src}'`))
  const text=readFileSync(new URL('../'+src.slice(2).split('?')[0],import.meta.url),'utf8')
  assert.match(text,/^<svg /)
  assert.doesNotMatch(text,/<image|data:image|base64/i,icon+' must be pure vector')
  assert.match(src,/\?v=\d+\.\d+\.\d+$/)
 }
 assert.equal(portraitSource('../evil'),null)
})
