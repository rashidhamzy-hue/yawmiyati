import {createFileRoute} from "@tanstack/react-router";
import {MarketPreview} from "@/components/store/MarketPreview";
import {metaCopy} from "@/lib/store/meta-copy";
import {loadPageSeed} from "@/lib/store/page-seed-loader";
export const Route=createFileRoute("/om/search")({
 validateSearch:(s:Record<string,unknown>)=>({q:typeof s.q==="string"?s.q.slice(0,120):""}),
 head:()=>({meta:[{title:metaCopy("om").searchTitle},{name:"description",content:metaCopy("om").searchDescription},{name:"robots",content:"noindex,nofollow"}]}),
 loader:()=>loadPageSeed("om",{rows:true}),
 component:SearchPage
});
function SearchPage(){const {q}=Route.useSearch(),seed=Route.useLoaderData();return <MarketPreview market="om" searchOnly initialSearch={q} initialRows={seed?.rows??null}/>;}
