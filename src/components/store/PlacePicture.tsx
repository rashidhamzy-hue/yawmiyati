import type {ReactNode} from "react";
import {PHONE,pictureSrc,pictureSrcSet,placedPicture,type PictureFile,type PictureId} from "@/lib/store/picture-places";

/**
 * The picture of one place (picture-places.ts): AVIF, then WebP, in several widths. Its width and height are always stated, so
 * nothing moves when it arrives; it loads when it comes near the screen, or at once with `first` (the page's first big picture,
 * which the route also announces with picturePreload). Every small drawing says itself that it is not urgent (1 Jan 2027: ten drawings on the
 * first screen were fetched beside the main picture, at the same urgency, and it came later). A place without a picture shows `children`: what stood there before.
 */
export function PlacePicture({id,sizes,first=false,soon=false,alt,className="",children=null}:{id:PictureId|null;sizes:string;first?:boolean;/** On the first screen but not its largest picture: asked for with the page, without jumping the queue. */soon?:boolean;alt?:string;className?:string;children?:ReactNode}){
 const p=id&&placedPicture(id);
 if(!p)return <>{children}</>;
 const sources=(file:PictureFile,media?:string)=>(["avif","webp"] as const).map(type=><source key={type+(media??"")} type={"image/"+type} srcSet={pictureSrcSet(file,type)} sizes={sizes} width={file.width} height={file.height} {...(media?{media}:{})}/>);
 return <picture className="contents" data-picture-place={id}>
  {p.phone&&sources(p.phone,PHONE)}{sources(p)}
  <img src={pictureSrc(p)} alt={alt??p.alt??""} width={p.width} height={p.height} {...(first?{fetchPriority:"high" as const}:soon?{decoding:"async" as const}:{decoding:"async" as const,loading:"lazy" as const,fetchPriority:"low" as const})} className={className}/>
 </picture>;
}
