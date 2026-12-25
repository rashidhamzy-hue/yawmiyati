import {shareMeta} from "@/lib/seo/share-meta";
import {sharedPageLinks} from "@/lib/seo/site";
import {editorialSchema,serializeEditorialSchema} from "@/lib/store/editorial-schema";
import {createFileRoute,notFound} from "@tanstack/react-router";
import {StoreCategoryPage} from "@/components/store/StoreCategoryPage";
import {categoryPageMetadata} from "@/lib/store/store-page-metadata";
import {loadPageSeed} from "@/lib/store/page-seed-loader";
import {PageSeedProvider} from "@/lib/store/page-seed";
import {sectionHeroPreload,storeSection} from "@/lib/store/sections";
import {sectionPageNumber} from "@/lib/store/section-browse";
import {StoreNotFound} from "@/components/store/StoreNotFound";
export const Route=createFileRoute("/ae/c/$slug")({
 // An address that names no section of the store is a real 404 (it answered 200 with an empty page until 13 Dec 2026).
 loader:({params})=>{if(!storeSection("ae",params.slug))throw notFound();return loadPageSeed("ae",{rows:true,section:params.slug});},
 notFoundComponent:()=><StoreNotFound market="ae" kind="section"/>,
 head:({params})=>{const m=categoryPageMetadata("ae",params.slug);const schema=editorialSchema("ae",params.slug);return {links:[...sectionHeroPreload("ae",params.slug),...(schema?sharedPageLinks("ae","/c/"+params.slug):[])],scripts:schema?[{type:"application/ld+json",children:serializeEditorialSchema(schema)}]:[],meta:shareMeta("ae",m,"/c/"+params.slug,params.slug)};},
 component:()=>{const {slug}=Route.useParams(),seed=Route.useLoaderData(),search=Route.useSearch() as {page?:unknown};return <PageSeedProvider seed={seed}><StoreCategoryPage market="ae" slug={slug} page={sectionPageNumber(search.page)}/></PageSeedProvider>;}
});
