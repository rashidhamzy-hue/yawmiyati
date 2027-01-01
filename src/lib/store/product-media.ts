/**
 * Same-origin delivery for released product pictures.
 *
 * The public catalogue only ever exposes a picture id (`<uuid>.<ext>`, or one of the supplier's older names: see media-url.ts). Browsers load
 * `/media/p/<id>` (full size) or `/media/p/360/<id>` (card size) from our own domain; the Worker
 * fetches the picture from the supplier's media host and Cloudflare keeps it at the edge.
 * Shoppers never see the supplier's host name, and the database serves no picture bytes.
 *
 * Strict shape: one fixed upstream host, plain file names (no path, no dots), picture extensions, two sizes.
 * Anything else is 404 — this is not an open proxy.
 */
import {MAX_STORED_VIDEO_BYTES,readThrough,type MediaBucket,type MediaContext} from "./media-store";
import {SUPPLIER_PICTURE_ID} from "../../../supabase/functions/_shared/brain/media-url";
/**
 * Studio pictures (session 16, 13 Dec 2026): a clean main picture made from the supplier's own photo by
 * `scripts/picture-studio.py` (cut out locally, centred on white). Id `studio-<uuid>.jpg`; the files live in our own
 * public Supabase Storage bucket `product-media` (`studio/<uuid>.jpg` and `studio/360/<uuid>.jpg`), never on the
 * supplier's host. Served through the same `/media/p/` paths, sizes and R2 copy as every product picture.
 */
export const STUDIO_MEDIA_ID=/^studio-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.jpg$/;
export const STUDIO_UPSTREAM="https://skhtunkknshvolturqlm.supabase.co/storage/v1/object/public/product-media/studio/";
/**
 * A local or CI run that points the storefront at a stand-in database (scripts/local-shop) reads studio pictures from that
 * same stand-in, never from the real bucket (25 Dec 2026: every CI run was downloading them). Without the setting, and on
 * the deployed store, this is STUDIO_UPSTREAM unchanged.
 */
export function studioUpstream(origin:string|undefined=(import.meta as {env?:Record<string,string|undefined>}).env?.["VITE_YAWMIYATI_SUPABASE_URL"]):string{
 const o=origin?.trim().replace(/\/+$/,"");
 return o&&o!==new URL(STUDIO_UPSTREAM).origin?o+new URL(STUDIO_UPSTREAM).pathname:STUDIO_UPSTREAM;
}
export const PRODUCT_MEDIA_SIZES=[360] as const;
/** Product videos: `/media/v/<uuid>.mp4`, same rules (fixed host, uuid names, no query). Range requests pass through. */
export const PRODUCT_VIDEO_ID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.mp4$/;
export const isProductVideoId=(value:unknown):value is string=>typeof value==="string"&&PRODUCT_VIDEO_ID.test(value);
export function productVideoPath(id:string){
 if(!isProductVideoId(id))throw Error("Invalid video id");
 return `/media/v/${id}`;
}
export type ProductMediaSize=typeof PRODUCT_MEDIA_SIZES[number];
/**
 * Studio pictures on a page (1 Jan 2027): `/media/w/<width>/studio-<uuid>.webp`, the same picture as WebP in the width the screen
 * needs, made once by light-picture.server.ts and kept in R2. The studio's own JPEG files were up to ten times heavier than what a
 * phone shows and held the main picture back. `/media/p/studio-….jpg` stays what it was, for share cards, structured data and the
 * product lists of the ad platforms, which want a JPEG. 1200 is the whole picture: never enlarged, most are 1,000 px.
 */
export const LIGHT_WIDTHS=[360,720,1200] as const;
const LIGHT_PATH=/^\/media\/w\/(360|720|1200)\/(studio-[0-9a-f-]{36})\.webp$/;
const lightPath=(id:string,width:typeof LIGHT_WIDTHS[number])=>`/media/w/${width}/${id.replace(/\.jpg$/,".webp")}`;
const UPSTREAM="https://media.taager.com/";

export const isProductMediaId=(value:unknown):value is string=>typeof value==="string"&&(SUPPLIER_PICTURE_ID.test(value)||STUDIO_MEDIA_ID.test(value));
export function productMediaPath(id:string,size?:ProductMediaSize){
 if(!isProductMediaId(id))throw Error("Invalid picture id");
 if(size&&STUDIO_MEDIA_ID.test(id))return lightPath(id,size);
 return size?`/media/p/${size}/${id}`:`/media/p/${id}`;
}

/**
 * The address of a picture for a platform that reads only JPEG and PNG (Meta and TikTok product lists). A studio picture is a
 * JPEG already and keeps its address; a supplier picture is `/media/j/<id>.jpg`, converted once by feed-picture.server.ts.
 */
export const productFeedPicture=(id:string)=>STUDIO_MEDIA_ID.test(id)?productMediaPath(id):isProductMediaId(id)?`/media/j/${id}.jpg`:productMediaPath(id);
/** `toJpeg`: the converter, handed in by the Worker (server.ts) so that no page a visitor loads ever carries it. */
export type ToJpeg=(webp:ArrayBuffer)=>Promise<ArrayBuffer>;
async function handleFeedPicture(request:Request,url:URL,upstream:typeof fetch,store:{bucket:MediaBucket|null;ctx?:MediaContext;toJpeg?:ToJpeg}):Promise<Response>{
 if(request.method!=="GET"&&request.method!=="HEAD")return new Response(null,{status:405});
 const id=/^\/media\/j\/([^/]+)\.jpg$/.exec(url.pathname)?.[1];
 if(url.search||!id||!SUPPLIER_PICTURE_ID.test(id))return new Response("Not found",{status:404});
 const got=await readThrough(store.bucket,`product/${id}.jpeg`,async()=>{
  const res=await upstream(source(id),{headers:{accept:"image/jpeg,image/png,image/*;q=0.8"},redirect:"manual",cf:{cacheEverything:true,cacheTtl:2592000}} as RequestInit);
  if(res.status===404||res.status===403||(res.status>=300&&res.status<400))return null;
  if(!res.ok||!(res.headers.get("content-type")??"").startsWith("image/webp"))return res;
  if(!store.toJpeg)throw Error("no converter");
  const bytes=await store.toJpeg(await res.arrayBuffer());
  return new Response(bytes,{headers:{"content-type":"image/jpeg","content-length":String(bytes.byteLength)}});
 },store.ctx);
 if(got.status==="missing")return new Response("Not found",{status:404});
 if(got.status==="error")return new Response(null,{status:502});
 return new Response(request.method==="HEAD"?null:got.body,{status:200,headers:{"content-type":got.type,"cache-control":"public, max-age=2592000, immutable","x-content-type-options":"nosniff",...(got.length?{"content-length":String(got.length)}:{})}});
}

/** `toWebp`: the converter, handed in by the Worker (server.ts) so that no page a visitor loads ever carries it. */
export type ToWebp=(jpeg:ArrayBuffer,width:number)=>Promise<ArrayBuffer>;
async function handleLightPicture(request:Request,url:URL,upstream:typeof fetch,store:{bucket:MediaBucket|null;ctx?:MediaContext;toWebp?:ToWebp}):Promise<Response>{
 if(request.method!=="GET"&&request.method!=="HEAD")return new Response(null,{status:405});
 const m=url.search?null:LIGHT_PATH.exec(url.pathname),id=m&&m[2]+".jpg";
 if(!m||!id||!STUDIO_MEDIA_ID.test(id))return new Response("Not found",{status:404});
 const answer=(body:BodyInit|null,type:string,length:number|null,age:string)=>new Response(request.method==="HEAD"?null:body,{status:200,headers:{"content-type":type,"cache-control":age,"x-content-type-options":"nosniff",...(length?{"content-length":String(length)}:{})}});
 // The studio's file, from our own copy when we hold it (the key of /media/p/), so the bucket it came from is not asked again.
 let plain:{bytes:ArrayBuffer;type:string}|null=null;
 const got=await readThrough(store.bucket,`product/w/${m[1]}/${m[2]}.webp`,async()=>{
  const from=await readThrough(store.bucket,`product/${id}.webp`,async()=>{
   const res=await upstream(source(id),{headers:{accept:"image/jpeg,image/*;q=0.8"},redirect:"manual",cf:{cacheEverything:true,cacheTtl:2592000}} as RequestInit);
   return res.status===404||res.status===403||res.status===400||(res.status>=300&&res.status<400)?null:res;
  },store.ctx);
  if(from.status==="missing")return null;
  if(from.status==="error")throw Error("no source");
  plain={bytes:await new Response(from.body).arrayBuffer(),type:from.type};
  if(!store.toWebp)throw Error("no converter");
  const bytes=await store.toWebp(plain.bytes,Number(m[1]));
  return new Response(bytes,{headers:{"content-type":"image/webp","content-length":String(bytes.byteLength)}});
 },store.ctx);
 if(got.status==="missing")return new Response("Not found",{status:404});
 if(got.status!=="error")return answer(got.body,got.type,got.length,"public, max-age=2592000, immutable");
 // Not converted: she still sees the picture, as the studio made it, and only for a while, so the next visit tries again.
 const whole=plain as {bytes:ArrayBuffer;type:string}|null;
 return whole?answer(whole.bytes,whole.type,whole.bytes.byteLength,"public, max-age=300"):new Response(null,{status:502});
}

/**
 * Sharp tiles: the 360 px card file only where the tile really is that small on screen; anywhere larger (desktop
 * grids, phones with dense screens) the browser takes the full picture. The 360 file upscaled looked pixelated.
 *
 * Built from PRODUCT_MEDIA_SIZES, so the list of files, the addresses the Worker accepts and what the browser is offered
 * cannot drift apart. A studio picture has three widths (LIGHT_WIDTHS): a 3x phone takes the middle one for a card and no longer the whole
 * picture. A supplier picture has only two files (25 Dec 2026): the 360 px one and the full one. A
 * middle width (480 or 640) would stop dense phones (3x screens) taking the full file for a 150-185 px tile, but a width
 * may be added to PRODUCT_MEDIA_SIZES only when BOTH sources can serve it: the supplier's media host at
 * `/<n>x<n>/<id>` (only 360 and 100 are known to answer) and our studio folder at `studio/<n>/<uuid>.jpg` (the picture
 * studio writes 360 only). Not checked here: no request leaves a local run. docs/handoff/SPEED-2026-12-25.md.
 */
export function productMediaSrcSet(id:string){
 if(STUDIO_MEDIA_ID.test(id))return LIGHT_WIDTHS.map(w=>`${lightPath(id,w)} ${w}w`).join(", ");
 return [...PRODUCT_MEDIA_SIZES.map(size=>`${productMediaPath(id,size)} ${size}w`),`${productMediaPath(id)} 1200w`].join(", ");
}
/**
 * `sizes` for each place a product picture is drawn: the width the picture really has on screen (measured at 390, 412,
 * 768 and 1350 px, 25 Dec 2026), so the browser asks for the card file wherever it is enough. The old "50vw" said 206 px
 * for a 184 px tile: at 1.75x that is 361 px, one more than the card file, and the phone took the full picture.
 */
/** Grid tiles: 2 columns on phones (16 px page margin, 12 px gap), 3 from 640 px, 4 from 1024 px (page at most 1216 px wide). */
export const PRODUCT_TILE_SIZES="(min-width: 1280px) 289px, (min-width: 1024px) calc(25vw - 31px), (min-width: 640px) calc(33.4vw - 27px), calc(50vw - 22px)";
/** Rail cards (ProductRail and the day's offers row): 42% of the row on phones, then 30%, 23% and six across. */
export const PRODUCT_RAIL_SIZES="(min-width: 1280px) 193px, (min-width: 1024px) calc(16.7vw - 21px), (min-width: 768px) calc(23vw - 11px), (min-width: 640px) calc(30vw - 15px), calc(42vw - 14px)";
/** The product page's gallery: the page width less its margins on phones, one column of two from 1024 px. */
export const PRODUCT_GALLERY_SIZES="(min-width: 1280px) 584px, (min-width: 1024px) calc(50vw - 56px), calc(100vw - 32px)";
/** A set page's cover: pictures side by side, each about half the page on phones; beside two small ones the first is two thirds. */
export const SET_COVER_SIZES={half:"(min-width: 1024px) 270px, calc(50vw - 30px)",wide:"(min-width: 1024px) 370px, calc(67vw - 30px)"} as const;
/** A small fixed thumbnail (a wide offer card: 112 px, 128 px from 640 px). */
export const PRODUCT_THUMB_SIZES="(min-width: 640px) 128px, 112px";

/** Where one allowed picture comes from: a studio picture from our bucket, anything else from the supplier's host. */
function source(id:string,size?:number):string{
 const studio=STUDIO_MEDIA_ID.exec(id);
 if(studio)return size?`${studioUpstream()}${size}/${studio[1]}.jpg`:`${studioUpstream()}${studio[1]}.jpg`;
 return size?`${UPSTREAM}${size}x${size}/${id}`:UPSTREAM+id;
}
/** Upstream URL for an allowed request, or null. */
export function productUpstream(url:URL):string|null{
 if(url.search)return null;
 const parts=url.pathname.split("/");
 // ["", "media", "p", id] or ["", "media", "p", size, id]
 if(parts[1]!=="media"||parts[2]!=="p")return null;
 if(parts.length===4&&isProductMediaId(parts[3]))return source(parts[3]);
 if(parts.length===5&&isProductMediaId(parts[4])&&(PRODUCT_MEDIA_SIZES as readonly number[]).includes(Number(parts[3]))&&String(Number(parts[3]))===parts[3])
  return source(parts[4],Number(parts[3]));
 return null;
}

/**
 * Product video. Our own copy (R2) first, with byte ranges, so a video the supplier later removes keeps playing and
 * no shopper request depends on the supplier's host. A miss is served from the source, and the whole file is copied
 * to R2 in the background (only when the source states its length and it is within MAX_STORED_VIDEO_BYTES).
 */
async function handleProductVideo(request:Request,url:URL,upstream:typeof fetch,store:{bucket:MediaBucket|null;ctx?:MediaContext}):Promise<Response>{
 if(request.method!=="GET"&&request.method!=="HEAD")return new Response(null,{status:405});
 const parts=url.pathname.split("/");
 if(url.search||parts.length!==4||!isProductVideoId(parts[3]))return new Response("Not found",{status:404});
 const range=request.headers.get("range");
 const m=range?/^bytes=(\d*)-(\d*)$/.exec(range):null;
 if(range&&(!m||(!m[1]&&!m[2])))return new Response(null,{status:416});
 const key="video/"+parts[3];
 const base:Record<string,string>={"cache-control":"public, max-age=2592000, immutable","accept-ranges":"bytes","x-content-type-options":"nosniff"};
 if(store.bucket){
  try{
   const head=await store.bucket.get(key,{range:{offset:0,length:1}});
   if(head&&head.size>0){
    const size=head.size,type=head.httpMetadata?.contentType??"video/mp4";
    let start=0,end=size-1;
    if(m){
     if(m[1]){start=Number(m[1]);if(m[2])end=Math.min(Number(m[2]),size-1);}
     else{start=Math.max(0,size-Number(m[2]));}
     if(!(start<=end)||start>=size)return new Response(null,{status:416,headers:{"content-range":`bytes */${size}`}});
    }
    const headers={...base,"content-type":type,"content-length":String(end-start+1),"x-media-source":"own-copy",...(m?{"content-range":`bytes ${start}-${end}/${size}`}:{})};
    if(request.method==="HEAD")return new Response(null,{status:m?206:200,headers});
    const part=await store.bucket.get(key,{range:{offset:start,length:end-start+1}});
    if(part?.body)return new Response(part.body,{status:m?206:200,headers});
   }
  }catch{/* fall through to the source */}
 }
 const res=await upstream(UPSTREAM+parts[3],{headers:range?{range}:{},redirect:"manual",
  ...(range?{}:{cf:{cacheEverything:true,cacheTtl:2592000}}),
 } as RequestInit);
 const type=res.headers.get("content-type")??"";
 if(res.status===404||res.status===403||(res.status>=300&&res.status<400))return new Response("Not found",{status:404});
 if((res.status!==200&&res.status!==206)||!type.startsWith("video/"))return new Response(null,{status:502});
 if(store.bucket&&store.ctx?.waitUntil){
  const bucket=store.bucket;
  store.ctx.waitUntil((async()=>{
   try{
    const full=await upstream(UPSTREAM+parts[3],{redirect:"manual"} as RequestInit);
    const length=Number(full.headers.get("content-length")??0),t=full.headers.get("content-type")??"";
    if(full.status===200&&full.body&&t.startsWith("video/")&&length>0&&length<=MAX_STORED_VIDEO_BYTES)await bucket.put(key,full.body,{httpMetadata:{contentType:t}});
    else await full.body?.cancel();
   }catch{/* the copy is a safeguard, never a blocker */}
  })());
 }
 const headers:Record<string,string>={...base,"content-type":type,"x-media-source":"source"};
 for(const h of ["content-length","content-range"]){const v=res.headers.get(h);if(v)headers[h]=v;}
 return new Response(request.method==="HEAD"?null:res.body,{status:res.status,headers});
}

export async function handleProductMedia(request:Request,upstream:typeof fetch=fetch,store:{bucket:MediaBucket|null;ctx?:MediaContext;toJpeg?:ToJpeg;toWebp?:ToWebp}={bucket:null}):Promise<Response|null>{
 const url=new URL(request.url);
 if(url.pathname.startsWith("/media/v/"))return handleProductVideo(request,url,upstream,store);
 if(url.pathname.startsWith("/media/j/"))return handleFeedPicture(request,url,upstream,store);
 if(url.pathname.startsWith("/media/w/"))return handleLightPicture(request,url,upstream,store);
 if(!url.pathname.startsWith("/media/p/"))return null;
 if(request.method!=="GET"&&request.method!=="HEAD")return new Response(null,{status:405});
 const target=productUpstream(url);
 if(!target)return new Response("Not found",{status:404});
 const a=request.headers.get("accept")??"";
 const accept=a.includes("image/webp")?"image/webp,image/*;q=0.8":"image/jpeg,image/png,image/*;q=0.8";
 // Our own copy first (R2): a picture the supplier later removes stays on the store. Key = path + negotiated format.
 const key=`product/${url.pathname.slice("/media/p/".length)}.${a.includes("image/webp")?"webp":"orig"}`;
 const got=await readThrough(store.bucket,key,async()=>{
  // Workers accept only "follow" or "manual"; a redirect from the media host is treated as missing.
  const res=await upstream(target,{headers:{accept},redirect:"manual",
   cf:{cacheEverything:true,cacheTtl:2592000,cacheKey:target+"#"+accept.split(",")[0]},
  } as RequestInit);
  return res.status===404||res.status===403||(res.status>=300&&res.status<400)?null:res;
 },store.ctx);
 if(got.status==="missing")return new Response("Not found",{status:404});
 if(got.status==="error")return new Response(null,{status:502});
 // Only our own headers go out: nothing from the upstream response identifies it.
 return new Response(request.method==="HEAD"?null:got.body,{status:200,headers:{
  "content-type":got.type,
  "cache-control":"public, max-age=2592000, immutable",
  "vary":"Accept",
  "x-content-type-options":"nosniff",
  ...(got.length?{"content-length":String(got.length)}:{}),
 }});
}
