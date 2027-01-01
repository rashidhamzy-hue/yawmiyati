import {pageRobots} from "@/lib/seo/indexing";
import {createFileRoute} from "@tanstack/react-router";
import {StoreCommerceGuard} from "@/components/store/StoreCommerceGuard";
import {metaCopy} from "@/lib/store/meta-copy";
import {resumePrecheck} from "@/lib/store/recently-viewed";
import {cartPhotoPrecheck} from "@/lib/store/cart-photo";
export const Route=createFileRoute("/iq/cart")({
 head:()=>({meta:[{title:metaCopy("iq").cartTitle},{name:"robots",content:pageRobots("/iq/cart")}],scripts:[{children:cartPhotoPrecheck("iq")+resumePrecheck("iq")}]}),
 component:()=> <StoreCommerceGuard market="iq" type="cart"/>
});
