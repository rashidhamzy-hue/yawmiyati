import {createFileRoute} from "@tanstack/react-router";
import {MarketPreview} from "@/components/store/MarketPreview";
import {metaCopy} from "@/lib/store/meta-copy";
import {loadPageSeed} from "@/lib/store/page-seed-loader";
export const Route=createFileRoute("/ae/search")({
 validateSearch:(s:Record<string,unknown>)=>({q:typeof s.q==="string"?s.q.slice(0,120):""}),
 head:()=>({meta:[{title:metaCopy("ae").searchTitle},{name:"description",content:metaCopy("ae").searchDescription},{name:"robots",content:"noindex,nofollow"}]}),
 loader:()=>loadPageSeed("ae",{rows:true}),
 component:SearchPage
});
function SearchPage(){const {q}=Route.useSearch(),seed=Route.useLoaderData();return <MarketPreview market="ae" searchOnly initialSearch={q} initialRows={seed?.rows??null}/>;}
