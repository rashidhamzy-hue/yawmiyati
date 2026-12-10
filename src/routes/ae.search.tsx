import {shareMeta} from "@/lib/seo/share-meta";
import {createFileRoute} from "@tanstack/react-router";
import {MarketPreview} from "@/components/store/MarketPreview";
import {metaCopy} from "@/lib/store/meta-copy";
import {loadPageSeed} from "@/lib/store/page-seed-loader";
export const Route=createFileRoute("/ae/search")({
 validateSearch:(s:Record<string,unknown>)=>({q:typeof s.q==="string"?s.q.slice(0,120):""}),
 head:()=>({meta:shareMeta("ae",{title:metaCopy("ae").searchTitle,description:metaCopy("ae").searchDescription,robots:"noindex,nofollow"},"/search")}),
 loader:()=>loadPageSeed("ae",{rows:true}),
 component:SearchPage
});
function SearchPage(){const {q}=Route.useSearch(),seed=Route.useLoaderData();return <MarketPreview market="ae" searchOnly initialSearch={q} initialRows={seed?.rows??null}/>;}
