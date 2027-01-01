import {pageRobots} from "@/lib/seo/indexing";
import {createFileRoute} from "@tanstack/react-router";
import {StoreCommerceGuard} from "@/components/store/StoreCommerceGuard";
import {metaCopy} from "@/lib/store/meta-copy";
import {resumePrecheck} from "@/lib/store/recently-viewed";
import {cartPhotoPrecheck} from "@/lib/store/cart-photo";
export const Route=createFileRoute("/ae/cart")({
 head:()=>({meta:[{title:metaCopy("ae").cartTitle},{name:"robots",content:pageRobots("/ae/cart")}],scripts:[{children:cartPhotoPrecheck("ae")+resumePrecheck("ae")}]}),
 component:()=> <StoreCommerceGuard market="ae" type="cart"/>
});
