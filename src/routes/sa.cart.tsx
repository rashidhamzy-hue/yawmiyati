import {createFileRoute} from "@tanstack/react-router";
import {StoreCommerceGuard} from "@/components/store/StoreCommerceGuard";
import {metaCopy} from "@/lib/store/meta-copy";
import {cartPhotoPrecheck} from "@/lib/store/cart-photo";
export const Route=createFileRoute("/sa/cart")({
 head:()=>({meta:[{title:metaCopy("sa").cartTitle},{name:"robots",content:"noindex,nofollow"}],scripts:[{children:cartPhotoPrecheck("sa")}]}),
 component:()=> <StoreCommerceGuard market="sa" type="cart"/>
});
