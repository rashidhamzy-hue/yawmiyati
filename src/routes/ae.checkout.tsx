import {createFileRoute} from "@tanstack/react-router";
import {StoreCommerceGuard} from "@/components/store/StoreCommerceGuard";
import {metaCopy} from "@/lib/store/meta-copy";
export const Route=createFileRoute("/ae/checkout")({
 head:()=>({meta:[{title:metaCopy("ae").checkoutTitle},{name:"robots",content:"noindex,nofollow"}]}),
 component:()=> <StoreCommerceGuard market="ae" type="checkout"/>
});
