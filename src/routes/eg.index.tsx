import {sharedPageLinks} from "@/lib/seo/site";
import {editorialSchema,serializeEditorialSchema} from "@/lib/store/editorial-schema";
import {createFileRoute} from "@tanstack/react-router";
import {MarketPreview} from "@/components/store/MarketPreview";
import {img,editorialRemote} from "@/lib/store/images";
import {editorialPreload} from "@/lib/store/editorial-srcset";
import {marketExperience} from "@/lib/store/market-experience";
import {metaCopy} from "@/lib/store/meta-copy";
const meta=metaCopy("eg"),picture=editorialRemote[marketExperience.eg.heroImage];
export const Route=createFileRoute("/eg/")({
 head:()=>({links:[editorialPreload(img[marketExperience.eg.heroImage]),...sharedPageLinks("eg")],scripts:[{type:"application/ld+json",children:serializeEditorialSchema(editorialSchema("eg")!)}],meta:[
  {title:meta.homeTitle},
  {name:"description",content:meta.homeDescription},
  {name:"robots",content:"noindex,nofollow"},
  {property:"og:title",content:meta.homeTitle},
  {property:"og:description",content:meta.homeShareDescription},
  {property:"og:type",content:"website"},{name:"twitter:card",content:"summary_large_image"},
  {property:"og:image",content:picture},{name:"twitter:image",content:picture}
 ]}),
 component:()=> <MarketPreview market="eg"/>
});
