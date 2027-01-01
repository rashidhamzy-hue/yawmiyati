import {pageRobots} from "@/lib/seo/indexing";
import {createFileRoute} from "@tanstack/react-router";
import {StoreCommerceGuard} from "@/components/store/StoreCommerceGuard";
import {metaCopy} from "@/lib/store/meta-copy";
import {resumePrecheck} from "@/lib/store/recently-viewed";
import {cartPhotoPrecheck} from "@/lib/store/cart-photo";
export const Route=createFileRoute("/sa/cart")({
 head:()=>({meta:[{title:metaCopy("sa").cartTitle},{name:"robots",content:pageRobots("/sa/cart")}],scripts:[{children:cartPhotoPrecheck("sa")+resumePrecheck("sa")}]}),
 component:()=> <StoreCommerceGuard market="sa" type="cart"/>
});
