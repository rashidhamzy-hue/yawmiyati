import {createFileRoute} from "@tanstack/react-router";
import {StoreOffersPage} from "@/components/store/StoreOffersPage";
import {metaCopy} from "@/lib/store/meta-copy";
import {canonicalLink} from "@/lib/seo/site";
export const Route=createFileRoute("/sa/offers")({
 head:()=>({links:canonicalLink("sa","/offers"),meta:[{title:metaCopy("sa").offersTitle},{name:"description",content:metaCopy("sa").offersDescription},{name:"robots",content:"noindex,nofollow"}]}),
 component:()=> <StoreOffersPage market="sa"/>
});
