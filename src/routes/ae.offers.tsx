import {createFileRoute} from "@tanstack/react-router";
import {StoreOffersPage} from "@/components/store/StoreOffersPage";
import {metaCopy} from "@/lib/store/meta-copy";
import {canonicalLink} from "@/lib/seo/site";
export const Route=createFileRoute("/ae/offers")({
 head:()=>({links:canonicalLink("ae","/offers"),meta:[{title:metaCopy("ae").offersTitle},{name:"description",content:metaCopy("ae").offersDescription},{name:"robots",content:"noindex,nofollow"}]}),
 component:()=> <StoreOffersPage market="ae"/>
});
