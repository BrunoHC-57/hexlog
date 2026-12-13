import test from 'node:test';
import assert from 'node:assert/strict';
import {makeTranslator,messageKeys,supportedLanguages} from '../i18n.mjs';
import {materialPickerLabels} from '../picker-presentation.mjs';
import {filterVehicleGroups} from '../vehicle-picker.mjs';
import {materials} from '../catalog.mjs';

test('los textos migrados existen en ES y EN; se mantienen las variables y la alternativa ES',()=>{
  assert.deepEqual(supportedLanguages,['es','en']);
  for(const lang of supportedLanguages){
    const t=makeTranslator(lang);
    for(const key of messageKeys){assert.notEqual(t(key),key);assert.ok(t(key).trim());}
    assert.deepEqual(t('war.number').match(/\{\w+\}/g),['{number}']);
  }
  assert.equal(makeTranslator('en')('war.number',{number:143}),'War 143');
  assert.equal(makeTranslator('fr')('war.number',{number:143}),'Guerra 143');
});

test('Chatarra y Salvage devuelven el mismo ID con el nombre del idioma activo',()=>{
  for(const [lang,visible] of [['es','Chatarra'],['en','Salvage']]){
    const {title,searchAliases}=materialPickerLabels('salvage',materials.salvage,lang);
    assert.equal(title,visible);
    const groups=[{label:lang==='es'?'Recursos':'Resources',entries:[{key:'salvage',title,role:searchAliases.join(' ')}]}];
    for(const needle of ['CHÁTARRA','salvage']){
      assert.deepEqual(filterVehicleGroups(groups,needle)[0].entries.map(({key,title})=>({key,title})),[{key:'salvage',title:visible}]);
    }
  }
});

test('language uses a separate preference and tolerates blocked storage',async()=>{
 const {readLanguage,writeLanguage,languageStorageKey}=await import('../i18n.mjs');
 const entries=new Map();
 const store={getItem:k=>entries.get(k),setItem:(k,v)=>entries.set(k,v)};
 assert.equal(readLanguage(store),'es');
 assert.equal(writeLanguage('en',store),true);
 assert.equal(readLanguage(store),'en');
 assert.deepEqual([...entries],[[languageStorageKey,'en']]);
 assert.equal(writeLanguage('fr',store),false);
 assert.equal(readLanguage(store),'en');
 assert.equal(readLanguage({getItem(){throw Error('blocked')}}),'es');
 assert.equal(writeLanguage('es',{setItem(){throw Error('blocked')}}),false);
});

test('Diary and Depot stay bilingual without changing catalog or record identifiers',async()=>{
 const {diaryFilterOptions}=await import('../diary-summary.mjs');
 const {diaryVehicleGroups}=await import('../diary-picker.mjs');
 const {stockpileItemOptions}=await import('../depots.mjs');
 const prev=globalThis.document;
 const sample=[{id:'one',type:'built',war:'143',world:'able',name:'Named vehicle',quantity:1}];
 try{
  globalThis.document={documentElement:{lang:'es'}};
  const es=diaryVehicleGroups('colonial','built');
  const depots=stockpileItemOptions({depotType:'storage',visibility:'public'});
  assert.equal(diaryFilterOptions(sample,'143','built')[0][1],'Todas las guerras');
  globalThis.document.documentElement.lang='en';
  const en=diaryVehicleGroups('colonial','built');
  const other=stockpileItemOptions({depotType:'storage',visibility:'public'});
  assert.equal(diaryFilterOptions(sample,'143','built')[0][1],'All wars');
  assert.match(diaryFilterOptions(sample,'143','built')[1][1],/Current war/);
  assert.deepEqual(en.flatMap(group=>group.entries.map(x=>x.key)),es.flatMap(group=>group.entries.map(x=>x.key)));
  assert.deepEqual(depots.map(x=>[x.key,x.category,x.formats]),other.map(x=>[x.key,x.category,x.formats]));
  assert.ok(en.some(group=>group.label.includes('Large ships')));
  assert.ok(other.some(row=>row.fixedFormat==='crate'&&row.title.endsWith(' crate')));
 }finally{globalThis.document=prev;}
});
