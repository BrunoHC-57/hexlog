import {materials, products, recipes, defaultChoices, canonicalProductRoute} from './catalog.mjs';
import {mpfOrders, normalizeMpf} from './mpf.mjs';
import {chassisFor} from './chassis.mjs';

const has = (obj, key) => Object.hasOwn(obj, key);
const bag = () => Object.create(null);

function allEntries(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(label + ': introduce un objeto de cantidades.');
  }
  return Object.entries(value);
}

function amount(value, id) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError('Cantidad no válida para ' + id);
  }
  return value;
}

function add(target, id, n) {
  if (!n) return;
  target[id] = amount((target[id] ?? 0) + amount(n, id), id);
}

function multiplied(inputs, times, target) {
  for (const [id, qty] of Object.entries(inputs)) {
    if (!has(materials, id)) throw new Error('Material desconocido: ' + id);
    add(target, id, amount(qty, id) * times);
  }
}

export function materialRecipe(id, options={}) {
  const available = has(recipes,id) ? recipes[id] : [];
  const selected = options[id] ?? defaultChoices[id];
  if (selected === 'external') return undefined;
  if (selected === undefined) return available[0];
  const recipe = available.find(r => r.id === selected);
  if (!recipe) throw new RangeError('Receta desconocida para ' + id + ': ' + selected);
  return recipe;
}

function dependencyOrder(direct, options) {
  const sorted = [], visiting = new Set(), visited = new Set();
  function visit(id) {
    if (visiting.has(id)) throw new Error('Ciclo de recetas en ' + id);
    if (visited.has(id)) return;
    if (!has(materials, id)) throw new Error('Material desconocido: ' + id);
    visiting.add(id);
    const recipe = materialRecipe(id, options);
    for (const dep of Object.keys(recipe?.inputs ?? {})) visit(dep);
    visiting.delete(id);
    visited.add(id);
    sorted.push(id);
  }
  for (const id of Object.keys(direct)) visit(id);
  return sorted.reverse();
}

function expand(direct, order, options, stock) {
  const demand = Object.assign(bag(), direct);
  const missing = bag(), remaining = Object.assign(bag(), stock), used = bag(), surplus = bag();
  const work = [];
  for (const id of order) {
    const need = demand[id] ?? 0;
    const take = Math.min(need, remaining[id] ?? 0);
    if (take) {
      used[id] = take;
      remaining[id] -= take;
    }
    const balance = need - take;
    if (!balance) continue;
    const recipe = materialRecipe(id, options);
    if (!recipe) {
      missing[id] = balance;
    } else {
      const unit = amount(recipe.out, id);
      if (!unit) throw new RangeError('La receta no produce unidades: ' + id);
      const batches = Math.ceil(balance / unit);
      const output = amount(batches * unit, id);
      multiplied(recipe.inputs, batches, demand);
      if (output > balance) surplus[id] = output - balance;
      work.push({
        id, recipeId:recipe.id, name:recipe.name, outputName:materials[id].name,
        site:recipe.site, minutes:recipe.minutes*batches, batches,
        quantity:output, needed:balance, ...(recipe.mw !== undefined ? {mw:recipe.mw} : {})
      });
    }
  }
  return {missing, work:work.reverse(), used, surplus};
}

export function cargo(id, quantity) {
  if (!has(materials, id)) throw new Error('Material desconocido: ' + id);
  const {name,unit,capacity,carrier,canister=null} = materials[id];
  amount(quantity,id);
  const canisters = canister ? Math.ceil(quantity / canister) : null;
  const transportQuantity = canister ? amount(canisters * canister, id) : quantity;
  const full = capacity ? Math.floor(quantity/capacity) : 0;
  const remainder = capacity ? quantity % capacity : quantity;
  const transportFull = capacity ? Math.floor(transportQuantity / capacity) : 0;
  const transportRemainder = capacity ? transportQuantity % capacity : transportQuantity;
  return {id, name, unit, quantity, capacity:capacity ?? null, carrier:carrier ?? null, full, remainder,
    loads: capacity ? transportFull + Number(transportRemainder > 0) : null,
    canister, canisters, transportQuantity, transportFull, transportRemainder};
}

// A route describes a complete order of one or more units; its input amounts
// and minutes are always per batch. Old catalog entries describe one unit.
export function productRoute(id, selected) {
  if (!has(products,id)) throw new Error('Producto desconocido: ' + id);
  const product = products[id];
  if (selected !== undefined && (typeof selected !== 'string' || !selected)) {
    throw new TypeError('Ruta de producción no válida para ' + id);
  }

  selected = canonicalProductRoute(id,selected);
  let route;
  if (product.routes !== undefined) {
    if (!Array.isArray(product.routes) || product.routes.length === 0) {
      throw new RangeError('El producto no tiene una ruta de producción: ' + id);
    }
    route = selected === undefined ? product.routes[0] : product.routes.find(r => r?.id === selected);
    if (!route && /^city-mpf-[3-9]$/.test(selected ?? '')) {
      const legacyCrates = Number(selected.at(-1));
      route = product.routes.find(r => r?.mpf && legacyCrates >= (r.mpf.min ?? 3) && legacyCrates <= (r.mpf.max ?? 9));
    }
    if (!route) throw new RangeError('Ruta de producción desconocida para ' + id + ': ' + selected);
  } else {
    if (selected !== undefined && selected !== 'default') {
      throw new RangeError('Ruta de producción desconocida para ' + id + ': ' + selected);
    }
    const output = Number.isSafeInteger(product.output) && product.output > 0 ? product.output : 1;
    route = {...product,id:'default',name:product.site ?? product.name,output};
  }

  if (typeof route.id !== 'string' || !route.id) throw new TypeError('Ruta sin id para ' + id);
  const output = amount(route.output,id);
  if (!output) throw new RangeError('La ruta no produce unidades: ' + id);
  const inputs = bag();
  for (const [ingredient, qty] of allEntries(route.inputs,'Materiales de ' + id)) {
    if (!has(materials,ingredient)) throw new Error('Material desconocido: ' + ingredient);
    add(inputs,ingredient,qty);
  }
  const minutes = route.minutes ?? null;
  if (minutes !== null && (!Number.isFinite(minutes) || minutes < 0)) {
    throw new RangeError('Tiempo de producción no válido para ' + id);
  }
  return {
    id:route.id,name:route.name ?? route.site ?? product.name,
    site:route.site ?? product.site,inputs:{...inputs},output,minutes,
    unit:route.unit ?? product.unit ?? 'ud.',
    ...(route.mpf !== undefined ? {mpf:normalizeMpf(route.mpf)} : {}),
    ...(route.mw !== undefined ? {mw:route.mw} : {}),
    ...((route.source ?? product.source) ? {source:route.source ?? product.source} : {})
  };
}

export function plan(items, choices={}, stock={}, productChoices={}, {includeChassis=false,lines}={}) {
  const direct = bag(), overrides = bag(), inventory = bag(), productSteps = [], detail = [], selectedRoutes = bag();
  for (const [id, selected] of allEntries(choices, 'Recetas')) {
    if (!has(materials,id)) throw new Error('Material desconocido: ' + id);
    overrides[id] = selected;
    if (typeof selected !== 'string') throw new TypeError('Receta no válida para ' + id);
    materialRecipe(id, overrides);
  }
  for (const [id, qty] of allEntries(stock, 'Inventario')) {
    if (!has(materials,id)) throw new Error('Material desconocido: ' + id);
    add(inventory, id, qty);
  }
  for (const [id, route] of allEntries(productChoices, 'Rutas de producción')) {
    if (typeof route !== 'string') throw new TypeError('Ruta de producción no válida para ' + id);
    selectedRoutes[id] = productRoute(id,route);
  }
  function priceProduct(id, qty, chain=new Set(), asChassis=false, lineId, lineRoute) {
    const product = products[id];
    // Choose the normal individual build for a chassis. A mass-production
    // choice on a separate goal is not an instruction to over-order here.
    const route = lineRoute ?? (!asChassis ? selectedRoutes[id] : undefined) ?? productRoute(id);
    const mpf = route.mpf ? mpfOrders(route,qty) : null;
    const batches = mpf?.crates ?? Math.ceil(qty/route.output);
    const produced = amount(batches*route.output,id);
    const inputs = bag();
    if (mpf) Object.assign(inputs,mpf.inputs);
    else multiplied(route.inputs,batches,inputs);
    for (const [key, cost] of Object.entries(inputs)) add(direct,key,cost);
    const minutes = mpf ? mpf.minutes : route.minutes === null ? null : route.minutes*batches;
    if (minutes !== null && !Number.isFinite(minutes)) {
      throw new RangeError('Tiempo de producción no válido para ' + id);
    }
    const chassis=[];
    if(includeChassis&&product.baseVehicle){
      const base=chassisFor(id);
      const next=new Set([...chain,id]);
      if(!base||next.has(base))chassis.push({name:product.baseVehicle,requested:produced,unpriced:true});
      else chassis.push(priceProduct(base,produced,next,true,lineId));
    }
    productSteps.push({
      id, kind:asChassis?'chassis':'product', name:product.name, site:route.site, routeId:route.id,
      ...(lineId!==undefined ? {lineId} : {}),
      batches, quantity:produced, needed:qty, minutes,
      ...(mpf ? {crates:mpf.crates,orders:mpf.orders} : {}),
      ...(route.mw !== undefined ? {mw:route.mw} : {})
    });
    return {
      id,name:product.name,requested:qty,produced,extra:produced-qty,
      ...(!asChassis && lineId!==undefined ? {lineId} : {}),
      batches,minutes,routeId:route.id,routeName:route.name,site:route.site,
      inputs:{...inputs},batchInputs:route.inputs,output:route.output,unit:route.unit,
      ...(mpf ? {crates:mpf.crates,orders:mpf.orders,unitsPerCrate:route.output,
        orderCount:mpf.orders.reduce((n,order)=>n+order.count,0)} : {}),
      ...(route.mw !== undefined ? {mw:route.mw} : {}),
      ...(route.source !== undefined ? {source:route.source} : {}),
      ...(chassis.length?{chassis}:{})
    };
  }
  if(lines!==undefined){
    if(!Array.isArray(lines)) throw new TypeError('Las líneas de la operación deben ser una lista.');
    const seen=new Set();
    for(const line of lines){
      if(!line||typeof line!=='object'||Array.isArray(line)) throw new TypeError('Línea de operación no válida.');
      const {id:lineId,productId,quantity,routeId}=line;
      if(typeof lineId!=='string'||!/^[A-Za-z0-9._:-]{1,160}$/.test(lineId)) {
        throw new TypeError('Identificador de línea no válido.');
      }
      if(seen.has(lineId)) throw new RangeError('Identificador de línea duplicado: '+lineId);
      seen.add(lineId);
      if(typeof productId!=='string'||!has(products,productId)) {
        throw new Error('Producto desconocido en la línea '+lineId+': '+String(productId));
      }
      if(!amount(quantity,lineId)) throw new RangeError('La línea '+lineId+' debe tener al menos una unidad.');
      const route=routeId===undefined ? undefined : productRoute(productId,routeId);
      detail.push(priceProduct(productId,quantity,new Set(),false,lineId,route));
    }
  }else{
    for(const [id,qty] of allEntries(items,'Objetivos')){
      if(!has(products,id))throw new Error('Producto desconocido: '+id);
      amount(qty,id);
      if(qty)detail.push(priceProduct(id,qty));
    }
  }
  const order = dependencyOrder(direct, overrides);
  const full = expand(direct, order, overrides, bag());
  const net = expand(direct, order, overrides, inventory);
  return {
    direct:{...direct},raw:{...full.missing},missing:{...net.missing},products:detail,
    steps:[...net.work,...productSteps],
    shopping:Object.entries(net.missing).map(([id,qty])=>cargo(id,qty)),
    used:{...net.used},surplus:{...net.surplus}
  };
}
