import {shareMeta} from "@/lib/seo/share-meta";
import {createFileRoute,notFound} from "@tanstack/react-router";
import {StoreCategoryPage} from "@/components/store/StoreCategoryPage";
import {categoryPageMetadata} from "@/lib/store/store-page-metadata";
import {loadPageSeed,sectionSeedOrRedirect} from "@/lib/store/page-seed-loader";
import {PageSeedProvider} from "@/lib/store/page-seed";
import {storeSection} from "@/lib/store/sections";
import {sectionHead} from "@/lib/seo/section-head";
import {sectionPageNumber} from "@/lib/store/section-browse";
import {StoreNotFound} from "@/components/store/StoreNotFound";
export const Route=createFileRoute("/eg/c/$slug")({
 // An address that names no section of the store is a real 404 (it answered 200 with an empty page until 13 Dec 2026).
 // `?page=N` is part of what the server reads: it sends that page's products only, and a page past the last one is redirected to the section.
 loaderDeps:({search})=>({page:sectionPageNumber((search as {page?:unknown}).page)}),
 loader:async({params,deps})=>{if(!storeSection("eg",params.slug))throw notFound();return sectionSeedOrRedirect("eg",params.slug,deps.page,await loadPageSeed("eg",{rows:true,section:params.slug,page:deps.page}));},
 notFoundComponent:()=><StoreNotFound market="eg" kind="section"/>,
 head:({params,loaderData,match})=>{const h=sectionHead("eg",params.slug,(match.search as {page?:unknown}).page,loaderData);const m=categoryPageMetadata("eg",params.slug,h.page);return {links:h.links,scripts:h.scripts,meta:shareMeta("eg",h.robots?{...m,robots:h.robots}:m,h.suffix,params.slug)};},
 component:()=>{const {slug}=Route.useParams(),seed=Route.useLoaderData(),search=Route.useSearch() as {page?:unknown};return <PageSeedProvider seed={seed}><StoreCategoryPage market="eg" slug={slug} page={sectionPageNumber(search.page)}/></PageSeedProvider>;}
});
