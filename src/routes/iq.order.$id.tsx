import {pageRobots} from "@/lib/seo/indexing";
import {createFileRoute} from "@tanstack/react-router";
import {StoreCommerceGuard} from "@/components/store/StoreCommerceGuard";
import {metaCopy} from "@/lib/store/meta-copy";
export const Route=createFileRoute("/iq/order/$id")({
 head:()=>({meta:[{title:metaCopy("iq").orderTitle},{name:"robots",content:pageRobots("/iq/order")}]}),
 component:()=> <StoreCommerceGuard market="iq" type="order"/>
});
