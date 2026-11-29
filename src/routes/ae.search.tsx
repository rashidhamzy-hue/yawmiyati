import {createFileRoute} from "@tanstack/react-router";
import {MarketPreview} from "@/components/store/MarketPreview";
import {metaCopy} from "@/lib/store/meta-copy";
export const Route=createFileRoute("/ae/search")({
 validateSearch:(s:Record<string,unknown>)=>({q:typeof s.q==="string"?s.q.slice(0,120):""}),
 head:()=>({meta:[{title:metaCopy("ae").searchTitle},{name:"description",content:metaCopy("ae").searchDescription},{name:"robots",content:"noindex,nofollow"}]}),
 component:SearchPage
});
function SearchPage(){const {q}=Route.useSearch();return <MarketPreview market="ae" searchOnly initialSearch={q}/>;}
