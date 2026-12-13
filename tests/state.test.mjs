import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initial,count,transfer,available,switchProfile,validate} from '../state.mjs';
test('tránsito a fac no duplica el material ni lo hace disponible antes de descargar',()=>{
 const s=initial();count(s,'salvage',5000,{stage:'transit'});
 assert.equal(available(s).salvage,undefined);
 transfer(s,'salvage',5000);assert.equal(s.transit.salvage,0);assert.equal(available(s).salvage,5000);
 assert.throws(()=>transfer(s,'salvage',5000));
});
test('el stock reservado no aparece libre para otros proyectos',()=>{
 const s=initial();s.projects.push({id:'s',war:'143',faction:'colonial',reserved:{}});
 count(s,'a3',40,{projectId:'s'});assert.equal(available(s).a3,0);assert.equal(available(s,'s').a3,40);
 assert.throws(()=>count(s,'a3',-1));
});
test('el stock vuelve al cambiar de facción y guerra sin mezclarse',()=>{
 const s=initial();count(s,'components',5000);
 switchProfile(s,'warden','143');assert.equal(s.stock.components,undefined);
 count(s,'components',50);switchProfile(s,'colonial','143');assert.equal(s.stock.components,5000);
 switchProfile(s,'colonial','144');assert.equal(s.stock.components,undefined);
 switchProfile(s,'warden','143');assert.equal(s.stock.components,50);
 assert.equal(validate(s).stock.components,50);
});
test('la copia valida cantidades y quita llaves peligrosas',()=>{
 const s=initial();s.stock.salvage=-1;assert.throws(()=>validate(s));
 const clean=validate(JSON.parse('{"version":1,"faction":"colonial","projects":[],"diary":[],"stock":{"__proto__":{"bad":true},"salvage":5}}'));
 assert.ok(!Object.hasOwn(clean.stock,'__proto__'));assert.equal(clean.stock.salvage,5);
});

test('los recuentos de contenedores están separados por guerra',async()=>{
 const {recordContainer,containerCount}=await import('../state.mjs');
 const s=initial();recordContainer(s);recordContainer(s);
 assert.equal(containerCount(s),2);
 switchProfile(s,'colonial','144');assert.equal(containerCount(s),0);
 recordContainer(s);assert.equal(containerCount(s,'143'),2);
 assert.equal(containerCount(validate(s),'144'),1);
});
test('las copias conservan cajas anotadas y descartan un campo de código privado',()=>{
 const s=initial();
 const row={id:'1',war:'143',faction:'colonial',location:'Sableport',stockpile:'Blindados',visibility:'private',item:'Lance-36',quantity:3,unit:'crate'};
 s.depots=[{...row,code:'solo-prueba'}];
 assert.deepEqual(validate(s).depots,[row]);
 assert.deepEqual(validate({...s,depots:undefined}).depots,[]);
 assert.throws(()=>validate({...s,depots:[{...row,quantity:-1}]}));
});

test('editar un proyecto de otra guerra y facción no mezcla existencias',async()=>{
 const {projectScopeState}=await import('../state.mjs');
 const s=initial(),project={id:'old',name:'Viejo',war:'142',faction:'warden',reserved:{}};
 s.projects.push(project);
 count(s,'salvage',50);
 const target=projectScopeState(s,project,{write:true});
 count(target,'salvage',5000,{projectId:project.id});
 assert.equal(s.war,'143');assert.equal(s.faction,'colonial');assert.equal(s.stock.salvage,50);
 assert.equal(available(projectScopeState(s,project),project.id).salvage,5000);
 assert.equal(available(projectScopeState(validate(s),project),project.id).salvage,5000);
 switchProfile(s,'warden','142');assert.equal(s.stock.salvage,5000);
});

test('un proyecto nuevo ignora el stock y el material anotado en otros proyectos',async()=>{
 const {projectRecorded,recordProjectMaterial}=await import('../state.mjs');
 const s=initial();
 s.stock.a4=60;
 const legacy={id:'legacy',name:'Antiguo',war:'143',faction:'colonial',reserved:{a4:20}};
 const fresh={id:'new',name:'Hasta',war:'143',faction:'colonial',materials:{}};
 s.projects=[legacy,fresh];
 assert.deepEqual(projectRecorded(legacy),{a4:20});
 assert.deepEqual(projectRecorded(fresh),{});
 recordProjectMaterial(fresh,'a4',5);
 assert.equal(projectRecorded(legacy).a4,20);
 assert.equal(s.stock.a4,60);
 assert.deepEqual(projectRecorded(validate(s).projects[1]),{a4:5});
});
test('el primer apunte conserva solo las cantidades propias de una ficha anterior',async()=>{
 const {projectRecorded,recordProjectMaterial}=await import('../state.mjs');
 const p={reserved:{navalHull:1,pcons:120}};
 recordProjectMaterial(p,'navalHull',1);
 assert.deepEqual(projectRecorded(p),{navalHull:2,pcons:120});
 assert.equal(p.reserved.navalHull,1);
 p.done=true;
 assert.throws(()=>recordProjectMaterial(p,'navalHull',1));
});
