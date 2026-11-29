import {createFileRoute} from "@tanstack/react-router";
import {StoreCommerceGuard} from "@/components/store/StoreCommerceGuard";
import {metaCopy} from "@/lib/store/meta-copy";
export const Route=createFileRoute("/eg/order/$id")({
 head:()=>({meta:[{title:metaCopy("eg").orderTitle},{name:"robots",content:"noindex,nofollow"}]}),
 component:()=> <StoreCommerceGuard market="eg" type="order"/>
});
