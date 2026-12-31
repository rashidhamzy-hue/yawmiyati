import type {ReactNode} from "react";
import {BRAND} from "@/lib/brand";
import type {PictureId} from "@/lib/store/picture-places";
import {PlacePicture} from "./PlacePicture";
/** Her name on a small tag, so that «هنا» is read as a name and not as "here". */
export function GuideTag({className=""}:{className?:string}){
 return BRAND.guideName?<span className={"ym-guide-tag "+className} data-guide-name="">{BRAND.guideName}</span>:null;
}
/** What the guide says: a rounded note with a small tail towards her. Words come from the dictionaries; she speaks in the first person. */
export function GuideSays({children,className=""}:{children:ReactNode;className?:string}){
 return <p className={"ym-bubble "+className} data-guide-says="">{children}</p>;
}
/** Hana at one moment of the shop: her picture with her name under it, and one true sentence of hers beside it. */
export function GuideMoment({id,sizes,says,first=false,className="",figure}:{id:PictureId;sizes:string;says?:string|undefined;first?:boolean;className?:string;/** The picture's own height. */figure:string}){
 return <div className={"flex items-end justify-center gap-3 "+className} data-guide-moment={id}>
  {says&&<GuideSays className="mb-auto mt-3 max-w-[11.5rem] text-start">{says}</GuideSays>}
  {/* Her name stands under her feet, never on them, and never on the line of her sentence (it read «هنا ضاعت هذه الصفحة»). */}
  <span className="inline-flex shrink-0 flex-col items-center gap-1"><PlacePicture id={id} sizes={sizes} first={first} className={figure}/><GuideTag/></span>
 </div>;
}
