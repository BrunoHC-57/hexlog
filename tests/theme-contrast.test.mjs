import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const css=readFileSync(new URL('../styles.css',import.meta.url),'utf8')
const vars=s=>Object.fromEntries([...s.matchAll(/--([\w-]+):#([0-9a-f]{6})\b/gi)].map(m=>[m[1],m[2]]))
const channels=x=>x.match(/../g).map(a=>parseInt(a,16)/255)
const lum=x=>channels(x).map(a=>a<=.04045?a/12.92:((a+.055)/1.055)**2.4).reduce((a,b,i)=>a+b*[.2126,.7152,.0722][i],0)
const contrast=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05)
test('both app themes have AA contrast for normal and muted labels and primary buttons',()=>{
 const colonial=vars(css.match(/^:root\{([^}]+)}/)[1])
 const warden={...colonial,...vars(css.match(/:root\[data-faction=warden\]\{([^}]+)}/)[1])}
 for(const theme of [colonial,warden]){
  for(const field of ['bg','panel','raised','accent-bg'])for(const label of ['text','muted','accent']){
   assert.ok(contrast(theme[label],theme[field])>=4.5,`${label} against ${field}`)
  }
  assert.ok(contrast(theme.ink,theme.accent)>=4.5)
  for(const field of ['panel','raised'])assert.ok(contrast(theme['control-border'],theme[field])>=3)
 }
 assert.notEqual(colonial.accent,warden.accent)
})
