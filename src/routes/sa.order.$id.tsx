import {pageRobots} from "@/lib/seo/indexing";
import {createFileRoute} from "@tanstack/react-router";
import {StoreCommerceGuard} from "@/components/store/StoreCommerceGuard";
import {metaCopy} from "@/lib/store/meta-copy";
export const Route=createFileRoute("/sa/order/$id")({
 head:()=>({meta:[{title:metaCopy("sa").orderTitle},{name:"robots",content:pageRobots("/sa/order")}]}),
 component:()=> <StoreCommerceGuard market="sa" type="order"/>
});
