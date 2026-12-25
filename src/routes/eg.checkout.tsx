import {pageRobots} from "@/lib/seo/indexing";
import {createFileRoute} from "@tanstack/react-router";
import {StoreCommerceGuard} from "@/components/store/StoreCommerceGuard";
import {metaCopy} from "@/lib/store/meta-copy";
export const Route=createFileRoute("/eg/checkout")({
 head:()=>({meta:[{title:metaCopy("eg").checkoutTitle},{name:"robots",content:pageRobots("/eg/checkout")}]}),
 component:()=> <StoreCommerceGuard market="eg" type="checkout"/>
});
