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
export const Route=createFileRoute("/om/c/$slug")({
 // An address that names no section of the store is a real 404 (it answered 200 with an empty page until 13 Dec 2026).
 // `?page=N` is part of what the server reads: it sends that page's products only, and a page past the last one is redirected to the section.
 loaderDeps:({search})=>({page:sectionPageNumber((search as {page?:unknown}).page)}),
 loader:async({params,deps})=>{if(!storeSection("om",params.slug))throw notFound();return sectionSeedOrRedirect("om",params.slug,deps.page,await loadPageSeed("om",{rows:true,section:params.slug,page:deps.page}));},
 notFoundComponent:()=><StoreNotFound market="om" kind="section"/>,
 head:({params,loaderData,match})=>{const h=sectionHead("om",params.slug,(match.search as {page?:unknown}).page,loaderData);const m=categoryPageMetadata("om",params.slug,h.page);return {links:h.links,scripts:h.scripts,meta:shareMeta("om",h.robots?{...m,robots:h.robots}:m,h.suffix,params.slug)};},
 component:()=>{const {slug}=Route.useParams(),seed=Route.useLoaderData(),search=Route.useSearch() as {page?:unknown};return <PageSeedProvider seed={seed}><StoreCategoryPage market="om" slug={slug} page={sectionPageNumber(search.page)}/></PageSeedProvider>;}
});
