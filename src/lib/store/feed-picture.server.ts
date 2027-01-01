/**
 * A supplier picture as a JPEG, for the product lists of Meta and TikTok (30 Dec 2026). Both take only JPEG and PNG, and every
 * picture on the supplier's media host is WebP, whatever its name ends with and whatever the request asks for: 57 of 100
 * products would have been refused. The picture is the same one, in its own size, on white where it was see-through; nothing is
 * drawn or changed. Decoders are the ones of Google's Squoosh (Apache 2.0). Loaded only for these addresses, once a picture:
 * the result is kept in our own store (media-store.ts), so no visitor's page ever waits for it.
 */
import webpDecoder from "@jsquash/webp/codec/dec/webp_dec.js";
import jpegEncoder from "@jsquash/jpeg/codec/enc/mozjpeg_enc.js";
import {defaultOptions} from "@jsquash/jpeg/meta";
import webpWasm from "@jsquash/webp/codec/dec/webp_dec.wasm?module";
import jpegWasm from "@jsquash/jpeg/codec/enc/mozjpeg_enc.wasm?module";

type Pixels={data:Uint8ClampedArray;width:number;height:number};
/** The decoder answers with the browser's ImageData, which the Workers runtime does not have. */
export function imageDataShim(){
 const g=globalThis as {ImageData?:unknown};
 g.ImageData??=class{data:Uint8ClampedArray;width:number;height:number;constructor(data:Uint8ClampedArray,width:number,height:number){this.data=data;this.width=width;this.height=height;}};
}
export const from=(wasm:unknown)=>({noInitialRun:true,instantiateWasm:(imports:WebAssembly.Imports,done:(i:WebAssembly.Instance)=>void)=>{const i=new WebAssembly.Instance(wasm as WebAssembly.Module,imports);done(i);return i.exports;}});
/** Kept between requests: the two finished tools, never a promise (a promise dies with the request that made it). */
let tools:{decode(b:ArrayBuffer):unknown;encode(d:Uint8ClampedArray,w:number,h:number,o:object):Uint8Array}|null=null;
async function start(){
 if(tools)return tools;
 imageDataShim();
 const [webp,jpeg]=await Promise.all([webpDecoder(from(webpWasm) as never),jpegEncoder(from(jpegWasm) as never)]);
 return tools={decode:b=>webp.decode(b),encode:(d,w,h,o)=>jpeg.encode(d as never,w,h,o as never)};
}
/** A picture larger than this is not converted: decoding it would take more memory than one request may use. */
const MAX_PIXELS=16_000_000;
/** The size a WebP file states in its first bytes, or null when it is not one we read. */
export function webpSize(b:Uint8Array):{width:number;height:number}|null{
 const s=(o:number)=>String.fromCharCode(b[o]!,b[o+1]!,b[o+2]!,b[o+3]!);
 if(b.length<30||s(0)!=="RIFF"||s(8)!=="WEBP")return null;
 if(s(12)==="VP8 ")return {width:(b[26]!|b[27]!<<8)&0x3fff,height:(b[28]!|b[29]!<<8)&0x3fff};
 if(s(12)==="VP8L")return {width:1+((b[22]!&0x3f)<<8|b[21]!),height:1+((b[24]!&0xf)<<10|b[23]!<<2|b[22]!>>6)};
 if(s(12)==="VP8X")return {width:1+(b[24]!|b[25]!<<8|b[26]!<<16),height:1+(b[27]!|b[28]!<<8|b[29]!<<16)};
 return null;
}
export async function webpToJpeg(bytes:ArrayBuffer):Promise<ArrayBuffer>{
 const size=webpSize(new Uint8Array(bytes));
 if(!size||size.width*size.height>MAX_PIXELS)throw Error("not a picture we convert");
 const t=await start(),p=t.decode(bytes) as Pixels|null;
 if(!p)throw Error("the picture cannot be read");
 const d=p.data;
 for(let i=0;i<d.length;i+=4){const a=d[i+3]!;if(a<255){for(let c=0;c<3;c++)d[i+c]=Math.round((d[i+c]!*a+255*(255-a))/255);d[i+3]=255;}}
 return new Uint8Array(t.encode(d,p.width,p.height,{...defaultOptions,quality:88})).buffer;
}
