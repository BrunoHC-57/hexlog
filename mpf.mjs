// Cost schedule verified against Foxhole 1.68's Mass Production Factory table.
export const MPF_SOURCE = 'https://foxhole.wiki.gg/wiki/Mass_Production_Factory';
const DISCOUNTS = [10,20,30,40,50,50,50,50,50];
const integer = (quantity,label) => {
  if (!Number.isSafeInteger(quantity) || quantity<0) throw new RangeError('Cantidad no válida: '+label);
  return quantity;
};

export function normalizeMpf({min=3,max=9}={}) {
  if (min!==3 || ![5,9].includes(max)) {
    throw new RangeError('El tamaño de pedido MPF debe ser 3–5 o 3–9 cajas.');
  }
  return {min,max};
}

// base contains the undiscounted ingredients and number of units for ONE crate.
// Supply published MPF machine minutes separately; Factory cycle times differ.
export function mpfRoute(base,{min=3,max=9,id='city-mpf',name='Producción en masa (MPF)',
    site='Mass Production Factory',minutes=null,source=MPF_SOURCE}={}) {
  return {id,name,site,inputs:base.inputs,output:base.output,minutes,source,
    ...(base.unit!==undefined?{unit:base.unit}:{}),mpf:normalizeMpf({min,max})};
}

// The in-game table floors each ingredient for each crate separately.
export function mpfOrderCost(crateInputs, crates) {
  integer(crates,'cajas MPF');
  if (crates<3 || crates>9) throw new RangeError('Un pedido MPF debe contener de 3 a 9 cajas.');
  return Object.fromEntries(Object.entries(crateInputs).map(([id,input])=>{
    integer(input,id);
    let cost=0;
    for(let i=0;i<crates;i++) {
      const rate=(100-DISCOUNTS[i])/10;
      // Exact integer computation of floor(input*rate/10) without multiplying
      // the full input by a rate near Number.MAX_SAFE_INTEGER.
      const discounted=Math.floor(input/10)*rate+Math.floor((input%10)*rate/10);
      cost=integer(cost+discounted,id);
    }
    return [id,cost];
  }));
}

export function mpfOrders(route, requested) {
  integer(requested,'producción MPF');
  const {min,max}=normalizeMpf(route.mpf);
  const crateSize=integer(route.output,'unidades por caja');
  if (!crateSize) throw new RangeError('La caja MPF no tiene unidades.');
  if (!requested) return {crates:0,orders:[],inputs:{},minutes:0};
  const rest=requested%crateSize;
  const crates=Math.max(min,(requested-rest)/crateSize+Number(rest>0));
  let whole=Math.floor(crates/max),remaining=crates%max;
  const pieces=[];
  // With decreasing marginal crate costs, concentrating crates in the fullest
  // legal orders is optimal. Borrow only enough from the last full order so
  // the remainder meets the minimum, instead of paying for surplus crates.
  if (remaining>0 && remaining<min) {
    whole--;
    pieces.push([max-(min-remaining),1]);
    remaining=min;
  }
  if (whole) pieces.unshift([max,whole]);
  if (remaining) pieces.push([remaining,1]);

  const inputs=Object.create(null);
  let minutes=route.minutes==null?null:0;
  const orders=pieces.map(([crates,count])=>{
    const batchInputs=mpfOrderCost(route.inputs,crates);
    for(const [id,n] of Object.entries(batchInputs)) inputs[id]=integer((inputs[id]??0)+n*count,id);
    const orderMinutes=route.minutes==null?null:route.minutes*crates;
    if(minutes!==null) minutes+=orderMinutes*count;
    const discount=DISCOUNTS.slice(0,crates).reduce((a,b)=>a+b,0)/crates;
    return {crates,count,discount,batchInputs,minutes:orderMinutes};
  });
  return {crates,orders,inputs:{...inputs},minutes};
}
