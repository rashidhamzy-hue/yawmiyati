import {pageRobots} from "@/lib/seo/indexing";
import {createFileRoute} from "@tanstack/react-router";
import {StoreCommerceGuard} from "@/components/store/StoreCommerceGuard";
import {metaCopy} from "@/lib/store/meta-copy";
export const Route=createFileRoute("/om/order/$id")({
 head:()=>({meta:[{title:metaCopy("om").orderTitle},{name:"robots",content:pageRobots("/om/order")}]}),
 component:()=> <StoreCommerceGuard market="om" type="order"/>
});
