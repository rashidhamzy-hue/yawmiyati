import {createFileRoute} from "@tanstack/react-router";
import {StoreOffersPage} from "@/components/store/StoreOffersPage";
import {metaCopy} from "@/lib/store/meta-copy";
import {canonicalLink} from "@/lib/seo/site";
export const Route=createFileRoute("/om/offers")({
 head:()=>({links:canonicalLink("om","/offers"),meta:[{title:metaCopy("om").offersTitle},{name:"description",content:metaCopy("om").offersDescription},{name:"robots",content:"noindex,nofollow"}]}),
 component:()=> <StoreOffersPage market="om"/>
});
