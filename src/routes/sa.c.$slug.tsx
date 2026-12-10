import {shareMeta} from "@/lib/seo/share-meta";
import {sharedPageLinks} from "@/lib/seo/site";
import {editorialSchema,serializeEditorialSchema} from "@/lib/store/editorial-schema";
import {createFileRoute} from "@tanstack/react-router";
import {StoreCategoryPage} from "@/components/store/StoreCategoryPage";
import {categoryPageMetadata} from "@/lib/store/store-page-metadata";
import {loadPageSeed} from "@/lib/store/page-seed-loader";
import {PageSeedProvider} from "@/lib/store/page-seed";
import {sectionHeroPreload} from "@/lib/store/sections";
export const Route=createFileRoute("/sa/c/$slug")({
 loader:({params})=>loadPageSeed("sa",{rows:true,section:params.slug}),
 head:({params})=>{const m=categoryPageMetadata("sa",params.slug);const schema=editorialSchema("sa",params.slug);return {links:[...sectionHeroPreload("sa",params.slug),...(schema?sharedPageLinks("sa","/c/"+params.slug):[])],scripts:schema?[{type:"application/ld+json",children:serializeEditorialSchema(schema)}]:[],meta:shareMeta("sa",m,"/c/"+params.slug,params.slug)};},
 component:()=>{const {slug}=Route.useParams(),seed=Route.useLoaderData();return <PageSeedProvider seed={seed}><StoreCategoryPage market="sa" slug={slug}/></PageSeedProvider>;}
});
