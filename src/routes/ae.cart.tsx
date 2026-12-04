import {createFileRoute} from "@tanstack/react-router";
import {StoreCommerceGuard} from "@/components/store/StoreCommerceGuard";
import {metaCopy} from "@/lib/store/meta-copy";
import {cartPhotoPrecheck} from "@/lib/store/cart-photo";
export const Route=createFileRoute("/ae/cart")({
 head:()=>({meta:[{title:metaCopy("ae").cartTitle},{name:"robots",content:"noindex,nofollow"}],scripts:[{children:cartPhotoPrecheck("ae")}]}),
 component:()=> <StoreCommerceGuard market="ae" type="cart"/>
});
