import {pageRobots} from "@/lib/seo/indexing";
import {createFileRoute} from "@tanstack/react-router";
import {StoreCommerceGuard} from "@/components/store/StoreCommerceGuard";
import {metaCopy} from "@/lib/store/meta-copy";
export const Route=createFileRoute("/ae/order/$id")({
 head:()=>({meta:[{title:metaCopy("ae").orderTitle},{name:"robots",content:pageRobots("/ae/order")}]}),
 component:()=> <StoreCommerceGuard market="ae" type="order"/>
});
