import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {renderNotice,noticeLinkText} from '../notices.mjs';
test('la privacidad explica datos locales, Drive opcional, comentarios sin servidor y cómo borrar, en ES y EN',()=>{
 for(const lang of ['es','en']){
  const text=renderNotice('privacy',lang);
  assert.match(text,lang==='es'?/no tiene servidor propio/:/no server of its own/);
  assert.match(text,lang==='es'?/códigos privados/:/stockpile access codes/);
  assert.match(text,lang==='es'?/Iniciar sesión con Google es opcional/:/Google sign-in is optional/);
  assert.match(text,lang==='es'?/no envía nada por sí mismo/:/sends nothing by itself/);
  assert.match(text,/GitHub Pages/);
  assert.match(text,/mailto:hexlog.web@gmail.com/);
  assert.match(text,/aepd\.es/);
  assert.match(text,/href="#credits"/);
  assert.doesNotMatch(text,/OpenAI|ChatGPT|Apps Script|beta privada|private beta/i);
 }
});
test('los créditos enlazan la licencia CC BY-NC, declaran dibujos originales y que no hay monetización',()=>{
 for(const lang of ['es','en']){
  const c=renderNotice('credits',lang);
  assert.match(c,/CC BY-NC 4\.0/);
  assert.match(c,/clapfoot\/warapi\/blob\/.+\/LICENSE.md/);
  assert.match(c,lang==='es'?/dibujos vectoriales originales/:/original vector drawings/);
  assert.match(c,lang==='es'?/no incluye anuncios ni monetización/:/no ads or monetisation/);
  assert.match(c,/wiki\.gg/);
 }
 assert.equal(noticeLinkText('es','privacy'),'Privacidad');
 assert.equal(noticeLinkText('en','credits'),'Credits');
});
test('los enlaces legales están en la barra lateral y el módulo está en la caché',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
 assert.match(html,/id="hx-legal-links".*href="#privacy".*href="#credits"/);
 assert.match(sw,/\.\/notices\.mjs\?v=0\.3\.0/);
});
