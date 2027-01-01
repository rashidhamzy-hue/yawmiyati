import {pageRobots} from "@/lib/seo/indexing";
import {sharedPageLinks} from "@/lib/seo/site";
import {editorialSchema,serializeEditorialSchema} from "@/lib/store/editorial-schema";
import {createFileRoute} from "@tanstack/react-router";
import {MarketPreview} from "@/components/store/MarketPreview";
import {img} from "@/lib/store/images";
import {SHARE_PICTURE} from "@/lib/seo/share-meta";
import {editorialPreload} from "@/lib/store/editorial-srcset";
import {HOME_HERO_SIZES,picturePreload} from "@/lib/store/picture-places";
import {marketExperience} from "@/lib/store/market-experience";
import {metaCopy} from "@/lib/store/meta-copy";
import {resumePrecheck} from "@/lib/store/recently-viewed";
import {loadPageSeed} from "@/lib/store/page-seed-loader";
import {PageSeedProvider} from "@/lib/store/page-seed";
const meta=metaCopy("iq"),picture=SHARE_PICTURE;
export const Route=createFileRoute("/iq/")({
 // The section strip lists only sections with products in them; the counts come with the first HTML. So does the answer to "are there offers today" (30 Dec 2026): the room of today's offers is kept only on a day that has them, so nothing jumps.
 loader:()=>loadPageSeed("iq",{counts:true,home:true,daily:true}),
 head:()=>({links:[...(picturePreload("home-hero",HOME_HERO_SIZES)??[editorialPreload(img[marketExperience.iq.heroImage])]),...sharedPageLinks("iq")],scripts:[{children:resumePrecheck("iq")},{type:"application/ld+json",children:serializeEditorialSchema(editorialSchema("iq")!)}],meta:[
  {title:meta.homeTitle},
  {name:"description",content:meta.homeDescription},
  {name:"robots",content:pageRobots("/iq")},
  {property:"og:title",content:meta.homeTitle},
  {property:"og:description",content:meta.homeShareDescription},
  {property:"og:type",content:"website"},{name:"twitter:card",content:"summary_large_image"},
  {property:"og:image",content:picture},{name:"twitter:image",content:picture}
 ]}),
 component:()=>{const seed=Route.useLoaderData();return <PageSeedProvider seed={seed}><MarketPreview market="iq"/></PageSeedProvider>;}
});
