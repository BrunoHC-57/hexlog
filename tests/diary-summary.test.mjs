import test from 'node:test'
import assert from 'node:assert/strict'
import {allDiaryWars,currentDiaryWar,diaryWorld,diaryHistory,diaryFilterOptions,parseDiaryWar,diaryQty,diaryTotals,removeDiaryRecord} from '../diary-summary.mjs'
import {initial,validate} from '../state.mjs'
const entries = [
 {id:'old',name:'Siren',type:'built',war:'42',quantity:1},
 {id:'able',name:'Siren',type:'destroyed',war:'42',quantity:2},
 {id:'able-old',name:'Siren',type:'destroyed',war:'41',quantity:4},
 {id:'charlie',name:'Siren',type:'destroyed',world:'charlie',war:'42',quantity:9},
 {id:'charlie-old',name:'Siren',type:'built',world:'charlie',war:'41',quantity:6},
]
test('same war number on different shards never mixes and old records default to ABLE',()=>{
 assert.equal(diaryWorld(entries[0]),'able')
 assert.deepEqual(diaryHistory(entries,'destroyed',currentDiaryWar,'42').map(e=>e.id),['able'])
 assert.deepEqual(diaryHistory(entries,'destroyed','charlie:42','42').map(e=>e.id),['charlie'])
 assert.deepEqual(diaryHistory(entries,'built',currentDiaryWar,'42').map(e=>e.id),['old'])
 assert.deepEqual(diaryHistory(entries,'destroyed',allDiaryWars,'42').map(e=>e.id),['able','able-old','charlie'])
 assert.deepEqual(diaryHistory(entries,'built','charlie:41','42').map(e=>e.id),['charlie-old'])
})
test('filter titles mention both the shard and the war number',()=>{
 const opts=new Map(diaryFilterOptions(entries,'42','destroyed'))
 assert.equal(opts.get(currentDiaryWar),'Guerra actual · ABLE 42')
 assert.equal(opts.get('charlie:42'),'CHARLIE · Guerra 42')
 assert.equal(opts.get('able:41'),'ABLE · Guerra 41')
 assert.ok(!opts.has('charlie:41'))
 assert.deepEqual([...opts.keys()], [allDiaryWars,currentDiaryWar,'able:41','charlie:42'])
 assert.deepEqual(diaryFilterOptions([], '42', 'destroyed'),[[allDiaryWars,'Todas las guerras']])
 assert.ok(!new Map(diaryFilterOptions(entries,'99','destroyed')).has(currentDiaryWar))
 assert.ok(!new Map(diaryFilterOptions([...entries,{...entries[0],id:'zero',type:'destroyed',war:'10',quantity:0}],'42','destroyed')).has('able:10'))
})
test('multiple entries of the same model add quantities, not events, preserving display name and known icon',()=>{
 const groups=[{entries:[{name:'Daimon “Siren”',icon:'avion'}]}]
 const total=diaryTotals([{name:'Daimon Siren',quantity:3},{name:'Daimon “Siren”',quantity:2},{name:'Otro',quantity:1}],groups)
 assert.equal(total.total,6)
 assert.deepEqual(total.cards.map(({records,...card})=>card),[{name:'Daimon “Siren”',quantity:5,icon:'avion'},{name:'Otro',quantity:1,icon:undefined}])
 assert.equal(diaryQty({quantity:-9}),0)
})
test('backup validation round-trips both legacy and CHARLIE diary entries',()=>{
 const restored=validate(JSON.parse(JSON.stringify({...initial(),diary:entries})))
 assert.deepEqual(restored.diary,entries)
})

test('war numbers allow Charlie and ABLE ranges with no bogus zero or separators',()=>{
 assert.equal(parseDiaryWar('144'),'144')
 assert.equal(parseDiaryWar('04'),'4')
 for (const bad of ['', '0', '-1', '1e2', '1.2', '1000000']) assert.equal(parseDiaryWar(bad),'')
})

test('card choices only include the matching model and records in the visible war and action',()=>{
 const list = diaryHistory(entries,'destroyed','charlie:42','42')
 const {cards} = diaryTotals(list)
 assert.deepEqual(cards[0].records.map(e=>e.id),['charlie'])
 const {cards:all} = diaryTotals(diaryHistory(entries,'destroyed',allDiaryWars,'42'))
 assert.deepEqual(all[0].records.map(e=>e.id),['able','able-old','charlie'])
 const next = removeDiaryRecord(entries, all[0].records[1])
 assert.deepEqual(next.map(e=>e.id),['old','able','charlie','charlie-old'])
 assert.equal(diaryTotals(diaryHistory(next,'destroyed',allDiaryWars,'42')).total,11)
 assert.equal(entries.length,5)
})
test('stale or ambiguous diary deletion cannot remove an updated or different record',()=>{
 assert.throws(()=>removeDiaryRecord(entries,{...entries[0],quantity:9}),/ya cambió/)
 assert.throws(()=>removeDiaryRecord(entries,{...entries[0],id:'missing'}),/ya cambió/)
 assert.throws(()=>removeDiaryRecord([...entries,{...entries[0]}],entries[0]),/ya cambió/)
})

test('partisan destruction and theft do not modify the ordinary counts or cross war filters',()=>{
 const all = [...entries,
   {id:'p',type:'partisan-destroyed',world:'charlie',war:'42',name:'Storm Cannon',quantity:1},
   {id:'t',type:'stolen',world:'able',war:'42',name:'Siren',quantity:2},
 ]
 assert.equal(diaryHistory(all,'destroyed',allDiaryWars,'42').length,3)
 assert.deepEqual(diaryHistory(all,'partisan-destroyed','charlie:42','42').map(e=>e.id),['p'])
 assert.deepEqual(diaryHistory(all,'stolen',currentDiaryWar,'42').map(e=>e.id),['t'])
 assert.deepEqual(diaryFilterOptions(all,'42','stolen').map(([key])=>key),[allDiaryWars,currentDiaryWar])
 assert.deepEqual(validate({...initial(),diary:all}).diary,all)
})
