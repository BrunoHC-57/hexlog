import test from 'node:test';
import assert from 'node:assert/strict';
import {mpfOrders,mpfOrderCost,mpfRoute} from '../mpf.mjs';
import {products} from '../catalog.mjs';
import {plan,productRoute} from '../core.mjs';

const shells=mpfRoute({inputs:{bmats:120,hemats:10},output:5},{minutes:55/6});
const fieldGuns=mpfRoute({inputs:{rmats:150},output:3},{max:5,minutes:125/3});
const withProduct=(run)=>{
  products.mpfTestShells={name:'120 mm (prueba)',routes:[
    {id:'city-factory',name:'Fábrica de ciudad',site:'Factory',output:5,inputs:{bmats:120,hemats:10},minutes:1},
    shells
  ]};
  try {return run();}
  finally {delete products.mpfTestShells;}
};

test('MPF applies and rounds each successive crate discount independently to each material',()=>{
  const aaExpected=[35,44,51,58,65,72,79];
  const shellExpected=[[288,24],[360,30],[420,35],[480,40],[540,45],[600,50],[660,55]];
  for(let n=3;n<=9;n++) {
    assert.equal(mpfOrderCost({hemats:15},n).hemats,aaExpected[n-3]);
    const [bmats,hemats]=shellExpected[n-3];
    assert.deepEqual(mpfOrderCost(shells.inputs,n),{bmats,hemats});
  }
  for(const [crates,cost] of [[3,360],[4,450],[5,525]]) assert.equal(mpfOrderCost(fieldGuns.inputs,crates).rmats,cost);
});

test('three-crate minimum produces real surplus and times reflect MPF minutes, not Factory cycle',()=>{
  const result=mpfOrders(shells,1);
  assert.equal(result.crates,3);
  assert.deepEqual(result.inputs,{bmats:288,hemats:24});
  assert.equal(result.minutes,27.5);
  assert.deepEqual(result.orders,[{crates:3,count:1,discount:20,batchInputs:{bmats:288,hemats:24},minutes:27.5}]);
  assert.equal(mpfOrders(fieldGuns,1).minutes,125);
});

test('optimizes legal orders without buying extra crates to cover remainders',()=>{
  const pattern=(route,n)=>mpfOrders(route,n*route.output).orders.flatMap(({count,crates})=>Array(count).fill(crates));
  assert.deepEqual(pattern(shells,10),[7,3]);
  assert.deepEqual(pattern(shells,11),[8,3]);
  assert.deepEqual(pattern(shells,12),[9,3]);
  assert.deepEqual(pattern(shells,18),[9,9]);
  assert.deepEqual(pattern(shells,20),[9,8,3]);
  assert.deepEqual(pattern(fieldGuns,6),[3,3]);
  assert.deepEqual(pattern(fieldGuns,7),[4,3]);
  assert.deepEqual(pattern(fieldGuns,8),[5,3]);
  assert.deepEqual(pattern(fieldGuns,11),[5,3,3]);
  assert.deepEqual(mpfOrders(fieldGuns,18).inputs,{rmats:720});
});

test('automatic costs match independent exhaustive order partitions',()=>{
  for (const route of [shells,fieldGuns]) {
    const {max,min}=route.mpf;
    const minCost=[0];
    const key=Object.keys(route.inputs)[0];
    for(let n=1;n<=60;n++){
      minCost[n]=Infinity;
      for(let i=min;i<=max && i<=n;i++) minCost[n]=Math.min(minCost[n],mpfOrderCost(route.inputs,i)[key]+minCost[n-i]);
      if (n>=min) assert.equal(mpfOrders(route,n*route.output).inputs[key],minCost[n]);
    }
  }
});

test('plan supports auto, alias and Factory choices and reports product output',()=>withProduct(()=>{
  const byFactory=plan({mpfTestShells:1},{},{},{mpfTestShells:'city-factory'});
  assert.equal(byFactory.products[0].produced,5);
  assert.equal(byFactory.direct.bmats,120);
  assert.equal(productRoute('mpfTestShells','city-mpf-9').id,'city-mpf');
  const actual=plan({mpfTestShells:49},{},{},{mpfTestShells:'city-mpf-3'});
  assert.deepEqual(actual.direct,{bmats:828,hemats:69});
  const detail=actual.products[0];
  assert.equal(detail.produced,50);
  assert.equal(detail.extra,1);
  assert.equal(detail.crates,10);
  assert.equal(detail.unitsPerCrate,5);
  assert.equal(detail.orderCount,2);
  assert.equal(detail.routeId,'city-mpf');
  assert.equal(actual.steps.at(-1).quantity,50);
  assert.equal(actual.steps.at(-1).orders[1].crates,3);
  assert.throws(()=>productRoute('mpfTestShells','city-mpf-2'),/desconocida/);
}));

test('legacy fixed route still resolves if it remains in the catalogue',()=>withProduct(()=>{
  const old={id:'city-mpf-3',name:'Antigua',site:'Mass Production Factory',output:15,inputs:{bmats:288,hemats:24},minutes:27.5};
  products.mpfTestShells.routes.push(old);
  assert.equal(productRoute('mpfTestShells','city-mpf-3').output,15);
  assert.equal(plan({mpfTestShells:20},{},{},{mpfTestShells:'city-mpf-3'}).products[0].produced,30);
}));

test('all catalog MPF routes can calculate a minimum order and a multi-order request',()=>{
  let checked=0;
  for(const [id,p] of Object.entries(products)) {
    for(const route of p.routes??[]) {
      if(!route.mpf) continue;
      checked++;
      const selected={[id]:route.id};
      const minimum=plan({[id]:1},{},{},selected).products[0];
      assert.equal(minimum.produced,route.output*3,id);
      assert.equal(minimum.orderCount,1,id);
      const multiple=plan({[id]:route.output*10-1},{},{},selected).products[0];
      assert.equal(multiple.produced,route.output*10,id);
      assert.equal(multiple.orders.reduce((n,order)=>n+order.crates*order.count,0),10,id);
      assert.ok(multiple.orders.every(row=>row.crates>=3 && row.crates<=route.mpf.max),id);
    }
  }
  assert.ok(checked>0);
});
