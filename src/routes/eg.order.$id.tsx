import {pageRobots} from "@/lib/seo/indexing";
import {createFileRoute} from "@tanstack/react-router";
import {StoreCommerceGuard} from "@/components/store/StoreCommerceGuard";
import {ORDER_PLACED_PRECHECK} from "@/lib/store/order-precheck";
import {metaCopy} from "@/lib/store/meta-copy";
export const Route=createFileRoute("/eg/order/$id")({
 head:()=>({meta:[{title:metaCopy("eg").orderTitle},{name:"robots",content:pageRobots("/eg/order")}],scripts:[{children:ORDER_PLACED_PRECHECK}]}),
 component:()=> <StoreCommerceGuard market="eg" type="order"/>
});
