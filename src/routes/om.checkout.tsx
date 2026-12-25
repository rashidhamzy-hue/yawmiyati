import {pageRobots} from "@/lib/seo/indexing";
import {createFileRoute} from "@tanstack/react-router";
import {StoreCommerceGuard} from "@/components/store/StoreCommerceGuard";
import {metaCopy} from "@/lib/store/meta-copy";
export const Route=createFileRoute("/om/checkout")({
 head:()=>({meta:[{title:metaCopy("om").checkoutTitle},{name:"robots",content:pageRobots("/om/checkout")}]}),
 component:()=> <StoreCommerceGuard market="om" type="checkout"/>
});
