/**
 * A studio picture as WebP in the width the screen needs (1 Jan 2027). Our studio writes JPEG files of about 1,000 px: as the main
 * picture of a product page one weighed 60 KB in the middle and up to 196 KB, three times a supplier picture, and it was what held
 * the page back on a slow phone (docs/handoff/SESSION-L.md). The picture is the same one, only smaller: nothing is drawn, cut or
 * changed, and it is never enlarged. Done once a picture and width, then kept in our own store (product-media.ts), about 0.1 s.
 */
import jpegDecoder from "@jsquash/jpeg/codec/dec/mozjpeg_dec.js";
import webpEncoder from "@jsquash/webp/codec/enc/webp_enc_simd.js";
import {defaultOptions} from "@jsquash/webp/meta";
import jpegWasm from "@jsquash/jpeg/codec/dec/mozjpeg_dec.wasm?module";
import webpWasm from "@jsquash/webp/codec/enc/webp_enc_simd.wasm?module";
import {from,imageDataShim} from "./feed-picture.server";
import {jpegSize,shrink,type Pixels} from "./shrink-picture";

/** Kept between requests: the two finished tools, never a promise (a promise dies with the request that made it). */
let tools:{decode(b:ArrayBuffer,turn:boolean):unknown;encode(d:Uint8ClampedArray,w:number,h:number,o:object):Uint8Array|null}|null=null;
async function start(){
 if(tools)return tools;
 imageDataShim();
 const [jpeg,webp]=await Promise.all([jpegDecoder(from(jpegWasm) as never),webpEncoder(from(webpWasm) as never)]);
 return tools={decode:(b,turn)=>jpeg.decode(b as never,turn),encode:(d,w,h,o)=>webp.encode(d as never,w,h,o as never)};
}
const MAX_PIXELS=6_000_000;
export async function jpegToWebp(bytes:ArrayBuffer,width:number):Promise<ArrayBuffer>{
 const size=jpegSize(new Uint8Array(bytes));
 if(!size||size.width*size.height>MAX_PIXELS)throw Error("not a picture we make lighter");
 const t=await start(),p=t.decode(bytes,true) as Pixels|null;
 if(!p)throw Error("the picture cannot be read");
 const s=shrink(p,width),out=t.encode(s.data,s.width,s.height,{...defaultOptions,quality:84});
 if(!out?.byteLength)throw Error("the picture cannot be written");
 return new Uint8Array(out).buffer;
}
