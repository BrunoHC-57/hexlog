import {products} from './catalog.mjs';
import {plan,productRoute} from './core.mjs';

const factory = route => !route?.mpf && route?.site?.startsWith('Factory · ');
const automaticMpf = route => Boolean(route?.mpf);

// Compare only a town Factory with automatic MPF. No assumptions about queue,
// tech/site access, power or converting unlike materials into a shared value.
export function cityRouteAdvice(id,requested,selected) {
  if (!Object.hasOwn(products,id) || !Number.isSafeInteger(requested) || requested<1) return null;
  let active;
  try {active=productRoute(id,selected);}
  catch {return null;}
  if (!factory(active) && !automaticMpf(active)) return null;

  const routes=products[id].routes ?? [];
  const paired=routes.find(factory(active)?automaticMpf:factory);
  if (!paired) return null;
  const cityRoute=factory(active)?active:productRoute(id,paired.id);
  const mpfRoute=automaticMpf(active)?active:productRoute(id,paired.id);
  if (cityRoute.unit!==mpfRoute.unit) return null;
  const quote = route => plan({[id]:requested},{},{},{[id]:route.id}).products[0];
  let town,mpf;
  try {town=quote(cityRoute);mpf=quote(mpfRoute);}
  catch {return null;}
  const requestedCrates=Math.ceil(requested/mpfRoute.output);
  if (requestedCrates<mpfRoute.mpf.min) {
    return automaticMpf(active) && town.produced<mpf.produced
      ? {route:'factory',reason:'minimum',minimum:mpfRoute.mpf.min}
      : null;
  }
  if (town.produced!==mpf.produced) return null;

  const preferred=factory(active)?mpf:town;
  const current=factory(active)?town:mpf;
  const materials=new Set([...Object.keys(current.inputs),...Object.keys(preferred.inputs)]);
  const savings=[];
  for(const key of materials){
    const delta=(current.inputs[key]??0)-(preferred.inputs[key]??0);
    if(delta<0) return null;
    if(delta>0) savings.push([key,delta]);
  }
  if(!savings.length) return null;
  return {route:factory(active)?'mpf':'factory',reason:'cheaper',savings:Object.fromEntries(savings)};
}
