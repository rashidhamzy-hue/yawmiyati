import {pageRobots} from "@/lib/seo/indexing";
import {sharedPageLinks} from "@/lib/seo/site";
import {editorialSchema,serializeEditorialSchema} from "@/lib/store/editorial-schema";
import {createFileRoute} from "@tanstack/react-router";
import {MarketPreview} from "@/components/store/MarketPreview";
import {img,editorialRemote} from "@/lib/store/images";
import {editorialPreload} from "@/lib/store/editorial-srcset";
import {HOME_HERO_SIZES,picturePreload} from "@/lib/store/picture-places";
import {marketExperience} from "@/lib/store/market-experience";
import {metaCopy} from "@/lib/store/meta-copy";
import {loadPageSeed} from "@/lib/store/page-seed-loader";
import {PageSeedProvider} from "@/lib/store/page-seed";
const meta=metaCopy("sa"),picture=editorialRemote[marketExperience.sa.heroImage];
export const Route=createFileRoute("/sa/")({
 // The section strip lists only sections with products in them; the counts come with the first HTML.
 loader:()=>loadPageSeed("sa",{counts:true,home:true}),
 head:()=>({links:[...(picturePreload("home-hero",HOME_HERO_SIZES)??[editorialPreload(img[marketExperience.sa.heroImage])]),...sharedPageLinks("sa")],scripts:[{type:"application/ld+json",children:serializeEditorialSchema(editorialSchema("sa")!)}],meta:[
  {title:meta.homeTitle},
  {name:"description",content:meta.homeDescription},
  {name:"robots",content:pageRobots("/sa")},
  {property:"og:title",content:meta.homeTitle},
  {property:"og:description",content:meta.homeShareDescription},
  {property:"og:type",content:"website"},{name:"twitter:card",content:"summary_large_image"},
  {property:"og:image",content:picture},{name:"twitter:image",content:picture}
 ]}),
 component:()=>{const seed=Route.useLoaderData();return <PageSeedProvider seed={seed}><MarketPreview market="sa"/></PageSeedProvider>;}
});
