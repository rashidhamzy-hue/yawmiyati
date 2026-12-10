import {shareMeta} from "@/lib/seo/share-meta";
import {sharedPageLinks} from "@/lib/seo/site";
import {editorialSchema,serializeEditorialSchema} from "@/lib/store/editorial-schema";
import {createFileRoute} from "@tanstack/react-router";
import {StoreCategoryPage} from "@/components/store/StoreCategoryPage";
import {categoryPageMetadata} from "@/lib/store/store-page-metadata";
import {loadPageSeed} from "@/lib/store/page-seed-loader";
import {PageSeedProvider} from "@/lib/store/page-seed";
import {sectionHeroPreload} from "@/lib/store/sections";
export const Route=createFileRoute("/iq/c/$slug")({
 loader:({params})=>loadPageSeed("iq",{rows:true,section:params.slug}),
 head:({params})=>{const m=categoryPageMetadata("iq",params.slug);const schema=editorialSchema("iq",params.slug);return {links:[...sectionHeroPreload("iq",params.slug),...(schema?sharedPageLinks("iq","/c/"+params.slug):[])],scripts:schema?[{type:"application/ld+json",children:serializeEditorialSchema(schema)}]:[],meta:shareMeta("iq",m,"/c/"+params.slug,params.slug)};},
 component:()=>{const {slug}=Route.useParams(),seed=Route.useLoaderData();return <PageSeedProvider seed={seed}><StoreCategoryPage market="iq" slug={slug}/></PageSeedProvider>;}
});
