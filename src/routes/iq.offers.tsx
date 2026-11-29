import {createFileRoute} from "@tanstack/react-router";
import {StoreOffersPage} from "@/components/store/StoreOffersPage";
import {metaCopy} from "@/lib/store/meta-copy";
import {canonicalLink} from "@/lib/seo/site";
export const Route=createFileRoute("/iq/offers")({
 head:()=>({links:canonicalLink("iq","/offers"),meta:[{title:metaCopy("iq").offersTitle},{name:"description",content:metaCopy("iq").offersDescription},{name:"robots",content:"noindex,nofollow"}]}),
 component:()=> <StoreOffersPage market="iq"/>
});
