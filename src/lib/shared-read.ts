/**
 * One read for many visitors, in the Workers runtime (30 Dec 2026, docs/handoff/SESSION-27.md, section 4).
 *
 * On Cloudflare a promise belongs to the request that made it. When that visitor leaves, the promise can never settle, and
 * every other request that waits for it fails or hangs. So nothing here ever gives one request's promise to another:
 * only a FINISHED value is shared. The first request reads (and `waitUntil` lets it finish when its visitor leaves); the others
 * look for the value with their own timers. If it does not come within `waitMs`, they read for themselves.
 * Never keep a promise in a module-level variable of server code: `src/test/shared-read.test.ts` fails on it.
 */
type Slot<T>={until:number;ended:{ok:true;value:T}|{ok:false;message:string}|null;
 /** Only for the request that made it (`owner`): a request may wait for its own promise. */
 owner:unknown;own:Promise<T>};
export type Slots<T>=Map<string,Slot<T>>;
const LOOK_MS=5;
const sleep=(ms:number)=>new Promise<void>(r=>setTimeout(r,ms));

/** True while somebody's read of this key is under way and may still be waited for. */
export const reading=<T>(slots:Slots<T>,key:string):boolean=>{const s=slots.get(key);return !!s&&!s.ended&&Date.now()<s.until;};

export async function sharedRead<T>(slots:Slots<T>,key:string,o:{waitMs:number;read:()=>Promise<T>;waitUntil?:((p:Promise<unknown>)=>void)|undefined;owner?:unknown}):Promise<T>{
 // Twice at most behind somebody else; then this request reads for itself, whatever the others do.
 for(let turn=0;turn<2;turn++){
  const slot=slots.get(key);
  if(!slot||!reading(slots,key))break;
  if(o.owner&&slot.owner===o.owner)return slot.own;
  while(!slot.ended&&Date.now()<slot.until)await sleep(LOOK_MS);
  if(slot.ended){if(slot.ended.ok)return slot.ended.value;throw Error(slot.ended.message);}
 }
 const own=o.read(),slot:Slot<T>={until:Date.now()+o.waitMs,ended:null,owner:o.owner??null,own};
 slots.set(key,slot);
 const done=own.then(value=>{slot.ended={ok:true,value};},(e:unknown)=>{slot.ended={ok:false,message:e instanceof Error?e.message:String(e)};}).then(()=>{if(slots.get(key)===slot)slots.delete(key);});
 o.waitUntil?.(done);
 return own;
}
