import {createFileRoute} from "@tanstack/react-router";
import {MarketPreview} from "@/components/store/MarketPreview";
import {metaCopy} from "@/lib/store/meta-copy";
export const Route=createFileRoute("/iq/search")({
 validateSearch:(s:Record<string,unknown>)=>({q:typeof s.q==="string"?s.q.slice(0,120):""}),
 head:()=>({meta:[{title:metaCopy("iq").searchTitle},{name:"description",content:metaCopy("iq").searchDescription},{name:"robots",content:"noindex,nofollow"}]}),
 component:SearchPage
});
function SearchPage(){const {q}=Route.useSearch();return <MarketPreview market="iq" searchOnly initialSearch={q}/>;}
