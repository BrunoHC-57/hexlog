// The notebook follows ABLE; historical and CHARLIE entries keep their explicit war.
export const ACTIVE_WAR_URL='https://war-service-live.foxholeservices.com/api/worldconquest/war';
export const WAR_FOLLOW_KEY='hexlog.war-follow.v1';
export const WAR_LAST_KEY='hexlog.able-last-war.v1';
export const WAR_REFRESH_MS=60000;
const safeWar=n=>Number.isSafeInteger(n)&&n>=1&&n<=999999;
export function readWarFollow(storage){
 try{return storage.getItem(WAR_FOLLOW_KEY)!=='manual'}catch{return true}
}
export function writeWarFollow(storage,automatic){
 try{storage.setItem(WAR_FOLLOW_KEY,automatic?'auto':'manual')}catch{/* The tab may still keep the choice. */}
}
function readCached(storage){
 try{const id=Number(storage.getItem(WAR_LAST_KEY));return safeWar(id)?String(id):null}catch{return null}
}
export function makeActiveWar({storage,fetcher=(...args)=>globalThis.fetch(...args),now=Date.now,onUpdate=()=>{}}={}){
 let war=readCached(storage);
 let status=war?'cached':'waiting',attempt=-Infinity,inFlight=null;
 const snapshot=()=>({war,status});
 function refresh({force=false}={}){
  if(inFlight)return inFlight;
  if(!force&&now()-attempt<WAR_REFRESH_MS)return Promise.resolve(snapshot());
  attempt=now();
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),7000);
  inFlight=Promise.resolve().then(async()=>{
   try{
    const reply=await fetcher(ACTIVE_WAR_URL,{signal:controller.signal,credentials:'omit',cache:'no-cache',redirect:'error'});
    if(!reply.ok)throw Error('war-unavailable');
    const data=await reply.json();
    if(!safeWar(data?.warNumber)||(war&&data.warNumber<Number(war)))throw Error('war-unavailable');
    const disk=readCached(storage);
    if(disk&&Number(disk)>data.warNumber){
     war=disk;status='unavailable';return snapshot();
    }
    war=String(data.warNumber);
    try{storage.setItem(WAR_LAST_KEY,war)}catch{/* Keep the confirmed war in memory. */}
    status='live';
   }catch{status='unavailable'}
   finally{clearTimeout(timer);inFlight=null;onUpdate(snapshot())}
   return snapshot();
  });
  return inFlight;
 }
 return {snapshot,refresh};
}
