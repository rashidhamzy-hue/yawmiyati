import {BRAND} from "@/lib/brand";

export type LogoSlot=keyof typeof BRAND.logo;
type LogoFile={file:string;width:number;height:number};
/** The file of one place, or of the wide place when that one is empty; null while no logo is drawn: the written name stands. */
export function logoFile(slot:LogoSlot,logo:Record<LogoSlot,LogoFile>=BRAND.logo):LogoFile|null{
 const own=logo[slot],wide=logo.wide,ok=(f:LogoFile)=>!!f.file&&f.width>0&&f.height>0;
 return ok(own)?own:ok(wide)?wide:null;
}
const HEIGHT:Record<LogoSlot,string>={wide:"h-11 sm:h-14",stacked:"h-24 sm:h-32",symbol:"h-10"};
/**
 * The store's sign in one place of the frame. With a file in the brand setting it is that drawing, at a fixed height and with its
 * own proportions; without one it is the written name in the heading font, exactly as before. The name itself is never written
 * here: it arrives as `name` from the dictionaries, which read the brand setting.
 */
export function BrandLogo({slot,name,narrow,logo}:{slot:LogoSlot;name:string;/** The place to use under 360 px (the symbol). */narrow?:LogoSlot;logo?:Record<LogoSlot,LogoFile>}){
 const main=logoFile(slot,logo),small=narrow?logoFile(narrow,logo):null;
 if(!main)return <>{name}<span aria-hidden="true">{BRAND.wordmarkMark}</span></>;
 const img=(f:LogoFile,which:LogoSlot,cls:string)=><img src={f.file} alt={name} width={f.width} height={f.height} decoding="async" className={HEIGHT[which]+" w-auto max-w-none "+cls} data-logo={which}/>;
 return small&&small.file!==main.file?<>{img(small,narrow!,"min-[360px]:hidden")}{img(main,slot,"max-[359px]:hidden")}</>:img(main,slot,"");
}
