import {createFileRoute} from "@tanstack/react-router";
import {StoreCommerceGuard} from "@/components/store/StoreCommerceGuard";
import {metaCopy} from "@/lib/store/meta-copy";
import {cartPhotoPrecheck} from "@/lib/store/cart-photo";
export const Route=createFileRoute("/om/cart")({
 head:()=>({meta:[{title:metaCopy("om").cartTitle},{name:"robots",content:"noindex,nofollow"}],scripts:[{children:cartPhotoPrecheck("om")}]}),
 component:()=> <StoreCommerceGuard market="om" type="cart"/>
});
