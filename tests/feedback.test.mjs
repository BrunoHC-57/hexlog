import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeFeedback,mailtoUrl,issueUrl,buildBody,FEEDBACK_EMAIL} from '../feedback.mjs';
const ok={type:'bug',section:'calc',title:'Falla el total',details:'Al añadir 2 tanques sale 0',expected:'Debería salir 600'};
const ctx={version:'0.3.0',language:'es'};
test('valida campos y bloquea direcciones de correo en el texto',()=>{
 assert.equal(normalizeFeedback(ok,ctx).title,'Falla el total');
 assert.throws(()=>normalizeFeedback({...ok,details:'escríbeme a yo@correo.com'},ctx),/emailFound/);
 assert.throws(()=>normalizeFeedback({...ok,title:''},ctx),/invalid/);
 assert.throws(()=>normalizeFeedback({...ok,section:'otra'},ctx),/invalid/);
 assert.throws(()=>normalizeFeedback({...ok,expected:''},ctx),/invalid/);
});
test('el correo y la incidencia de GitHub llevan el texto codificado y nada más',()=>{
 const p=normalizeFeedback(ok,ctx);
 const url=mailtoUrl(p);
 assert.ok(url.startsWith('mailto:'+FEEDBACK_EMAIL+'?subject='));
 assert.match(decodeURIComponent(url),/\[HEXLOG ERROR\] Falla el total/);
 assert.match(buildBody(p),/Resultado esperado:\nDebería salir 600/);
 assert.doesNotMatch(mailtoUrl(p,{withBody:false}),/body=/);
 assert.match(issueUrl(p),/^https:\/\/github\.com\/BrunoHC-57\/hexlog\/issues\/new\?title=.*&labels=bug$/);
 assert.match(issueUrl(normalizeFeedback({type:'idea',section:'map',title:'x',details:'y'},ctx)),/labels=enhancement$/);
});
test('el módulo no hace peticiones de red ni usa /api',async()=>{
 const {readFileSync}=await import('node:fs');
 const src=readFileSync(new URL('../feedback.mjs',import.meta.url),'utf8');
 assert.doesNotMatch(src,/fetch\(|XMLHttpRequest|\/api\//);
});
