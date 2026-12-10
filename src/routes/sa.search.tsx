import {shareMeta} from "@/lib/seo/share-meta";
import {createFileRoute} from "@tanstack/react-router";
import {MarketPreview} from "@/components/store/MarketPreview";
import {metaCopy} from "@/lib/store/meta-copy";
import {loadPageSeed} from "@/lib/store/page-seed-loader";
export const Route=createFileRoute("/sa/search")({
 validateSearch:(s:Record<string,unknown>)=>({q:typeof s.q==="string"?s.q.slice(0,120):""}),
 head:()=>({meta:shareMeta("sa",{title:metaCopy("sa").searchTitle,description:metaCopy("sa").searchDescription,robots:"noindex,nofollow"},"/search")}),
 loader:()=>loadPageSeed("sa",{rows:true}),
 component:SearchPage
});
function SearchPage(){const {q}=Route.useSearch(),seed=Route.useLoaderData();return <MarketPreview market="sa" searchOnly initialSearch={q} initialRows={seed?.rows??null}/>;}
