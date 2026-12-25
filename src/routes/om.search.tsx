import {shareMeta} from "@/lib/seo/share-meta";
import {createFileRoute} from "@tanstack/react-router";
import {MarketPreview} from "@/components/store/MarketPreview";
import {metaCopy} from "@/lib/store/meta-copy";
import {loadPageSeed} from "@/lib/store/page-seed-loader";
import {PageSeedProvider} from "@/lib/store/page-seed";
import {sectionPageNumber} from "@/lib/store/section-browse";
export const Route=createFileRoute("/om/search")({
 // `?page=N` names a later page of the results (a real address, like a section's pages); the first page has no parameter.
 validateSearch:(s:Record<string,unknown>)=>{const page=sectionPageNumber(s["page"]);return {q:typeof s["q"]==="string"?s["q"].slice(0,120):"",...(page>1?{page}:{})};},
 head:()=>({meta:shareMeta("om",{title:metaCopy("om").searchTitle,description:metaCopy("om").searchDescription},"/search")}),
 // The server works out the one page of results the address asks for (12 products); the page never carries the catalogue.
 loaderDeps:({search})=>({q:search.q,page:search.page??1}),
 loader:({deps})=>loadPageSeed("om",{search:{q:deps.q,page:deps.page}}),
 component:SearchPage
});
function SearchPage(){const {q,page}=Route.useSearch(),seed=Route.useLoaderData();return <PageSeedProvider seed={seed}><MarketPreview market="om" searchOnly initialSearch={q} initialPage={page??1}/></PageSeedProvider>;}
