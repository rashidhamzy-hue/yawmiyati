import {pageRobots} from "@/lib/seo/indexing";
import {createFileRoute} from "@tanstack/react-router";
import {StoreCommerceGuard} from "@/components/store/StoreCommerceGuard";
import {metaCopy} from "@/lib/store/meta-copy";
import {resumePrecheck} from "@/lib/store/recently-viewed";
import {cartPhotoPrecheck} from "@/lib/store/cart-photo";
export const Route=createFileRoute("/om/cart")({
 head:()=>({meta:[{title:metaCopy("om").cartTitle},{name:"robots",content:pageRobots("/om/cart")}],scripts:[{children:cartPhotoPrecheck("om")+resumePrecheck("om")}]}),
 component:()=> <StoreCommerceGuard market="om" type="cart"/>
});
