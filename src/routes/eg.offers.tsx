import {createFileRoute} from "@tanstack/react-router";
import {StoreOffersPage} from "@/components/store/StoreOffersPage";
import {metaCopy} from "@/lib/store/meta-copy";
import {canonicalLink} from "@/lib/seo/site";
export const Route=createFileRoute("/eg/offers")({
 head:()=>({links:canonicalLink("eg","/offers"),meta:[{title:metaCopy("eg").offersTitle},{name:"description",content:metaCopy("eg").offersDescription},{name:"robots",content:"noindex,nofollow"}]}),
 component:()=> <StoreOffersPage market="eg"/>
});
