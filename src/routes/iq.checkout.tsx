import {pageRobots} from "@/lib/seo/indexing";
import {createFileRoute} from "@tanstack/react-router";
import {StoreCommerceGuard} from "@/components/store/StoreCommerceGuard";
import {metaCopy} from "@/lib/store/meta-copy";
export const Route=createFileRoute("/iq/checkout")({
 head:()=>({meta:[{title:metaCopy("iq").checkoutTitle},{name:"robots",content:pageRobots("/iq/checkout")}]}),
 component:()=> <StoreCommerceGuard market="iq" type="checkout"/>
});
