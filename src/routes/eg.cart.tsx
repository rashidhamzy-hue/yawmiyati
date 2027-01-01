import {pageRobots} from "@/lib/seo/indexing";
import {createFileRoute} from "@tanstack/react-router";
import {StoreCommerceGuard} from "@/components/store/StoreCommerceGuard";
import {metaCopy} from "@/lib/store/meta-copy";
import {resumePrecheck} from "@/lib/store/recently-viewed";
import {cartPhotoPrecheck} from "@/lib/store/cart-photo";
export const Route=createFileRoute("/eg/cart")({
 head:()=>({meta:[{title:metaCopy("eg").cartTitle},{name:"robots",content:pageRobots("/eg/cart")}],scripts:[{children:cartPhotoPrecheck("eg")+resumePrecheck("eg")}]}),
 component:()=> <StoreCommerceGuard market="eg" type="cart"/>
});
