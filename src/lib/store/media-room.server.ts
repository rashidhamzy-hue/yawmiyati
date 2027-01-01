/**
 * How full our picture store is (1 Jan 2027, session M3): every picture under /media/ is kept, until the kept pictures together reach
 * 2 GB (the free storage ends at 10 GB and nothing may cost money). Counted on 1 Jan 2027: 2,395 supplier pictures of about 21 KB, their
 * 360 px files of about 10 KB and 2,240 pictures of our own, far under 1 GB. The limit is for what nobody planned: the addresses accept any picture of the supplier.
 *
 * Full means: what we hold is still served, nothing new is kept, and a picture we do not hold comes from its source, as before.
 * The sum is a small note in the bucket (`media-room.json`), written again when it is an hour old: one listing of 1,000 names per thousand
 * pictures. Between two countings each Worker adds what it stored itself. Not known: nothing new is kept.
 */
import type {MediaBucket,MediaContext} from "./media-store";
export const MEDIA_LIMIT_BYTES=2*1024**3;
/** Room left for what other Workers store between two countings. */
const STOP_AT=MEDIA_LIMIT_BYTES*0.9,COUNT_AGAIN_MS=3_600_000,LOOK_AGAIN_MS=600_000,NOTE="media-room.json",PREFIXES=["product/","editorial/"] as const,MAX_LISTS=40;
type Listed={objects:{size:number}[];truncated?:boolean;cursor?:string};
type Counted=MediaBucket&{list?(o:{prefix:string;cursor?:string;limit?:number}):Promise<Listed>};
let held:{at:number;bytes:number}|null=null,looking:number=-Infinity;
export const resetMediaRoom=()=>{held=null;looking=-Infinity;};

async function count(bucket:Counted):Promise<number>{
 let bytes=0,lists=0;
 for(const prefix of PREFIXES){
  let cursor:string|undefined;
  do{
   if(++lists>MAX_LISTS)return MEDIA_LIMIT_BYTES;
   const page=await bucket.list!({prefix,limit:1000,...(cursor?{cursor}:{})});
   for(const o of page.objects)bytes+=o.size;
   cursor=page.truncated?page.cursor:undefined;
  }while(cursor);
 }
 return bytes;
}
async function look(bucket:Counted,now:number):Promise<void>{
 const note=await bucket.get(NOTE);
 if(note?.body){
  const v=await new Response(note.body).json().catch(()=>null) as {at?:unknown;bytes?:unknown}|null;
  if(typeof v?.at==="number"&&typeof v.bytes==="number"&&now-v.at<COUNT_AGAIN_MS){held={at:now,bytes:Math.max(v.bytes,held?.bytes??0)};return;}
 }
 const bytes=await count(bucket);
 held={at:now,bytes};
 await bucket.put(NOTE,new TextEncoder().encode(JSON.stringify({at:now,bytes})).buffer as ArrayBuffer,{httpMetadata:{contentType:"application/json"}});
}
/** The same bucket, which keeps nothing new once it is full. The counting never holds a picture back: it happens after the answer. */
export function withRoom(bucket:MediaBucket|null,ctx?:MediaContext,now:()=>number=Date.now):MediaBucket|null{
 if(!bucket)return null;
 const b=bucket as Counted;
 return {get:(key,options)=>b.get(key,options),put:async(key,value,options)=>{
  if(typeof b.list!=="function")return b.put(key,value,options);
  const t=now();
  if((!held||t-held.at>=LOOK_AGAIN_MS)&&t-looking>=30_000){
   looking=t;
   const work=look(b,t).catch(()=>undefined);
   if(ctx?.waitUntil)ctx.waitUntil(work);
   if(!held)await work;
  }
  if(!held||held.bytes>=STOP_AT)return undefined;
  held.bytes+=value instanceof ArrayBuffer?value.byteLength:0;
  return b.put(key,value,options);
 }};
}
