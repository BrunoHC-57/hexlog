const KEY='hexlog.google-tab.v1';
export function makeTabSession(storage=()=>globalThis.sessionStorage,now=()=>Date.now()){
 const valid=x=>x&&typeof x.token==='string'&&x.token.length>0&&x.token.length<=6000&&
  Number.isFinite(x.expires)&&x.expires>now()+5000&&x.expires<=now()+86400000;
 const saved=x=>({token:x.token,expires:x.expires,...(/^[a-f0-9]{64}$/.test(x.workspace??'')?{workspace:x.workspace}:{})});
 function clear(){try{storage()?.removeItem(KEY);}catch{/* Browser may disallow storage. */}}
 let status='missing';
 return {
  read(){
   try{
    const cache=storage();if(!cache){status='blocked';return null;}
    const raw=cache.getItem(KEY);const value=JSON.parse(raw??'null');
    if(valid(value)){status='ready';return saved(value);}
    status=value?.expires<=now()+5000?'expired':'missing';if(raw!==null)clear();
   }catch{status='blocked';}
   return null;
  },
  write(value){
   if(!valid(value)){clear();status='expired';return false;}
   try{
    const cache=storage();if(!cache){status='blocked';return false;}
    const raw=JSON.stringify(saved(value));cache.setItem(KEY,raw);
    if(cache.getItem(KEY)===raw){status='ready';return true;}
   }catch{/* Session remains available until reload. */}
   status='blocked';return false;
  },
  status:()=>status,
  clear
 };
}
