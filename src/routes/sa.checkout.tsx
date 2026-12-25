import {pageRobots} from "@/lib/seo/indexing";
import {createFileRoute} from "@tanstack/react-router";
import {StoreCommerceGuard} from "@/components/store/StoreCommerceGuard";
import {metaCopy} from "@/lib/store/meta-copy";
export const Route=createFileRoute("/sa/checkout")({
 head:()=>({meta:[{title:metaCopy("sa").checkoutTitle},{name:"robots",content:pageRobots("/sa/checkout")}]}),
 component:()=> <StoreCommerceGuard market="sa" type="checkout"/>
});
