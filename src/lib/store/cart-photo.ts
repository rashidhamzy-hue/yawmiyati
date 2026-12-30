/** The empty cart's photo, and a head script that starts it with the page when this store's cart is empty. */
import type {MarketCode} from "./markets";
import {img} from "./images";
import {editorialSrcSet} from "./editorial-srcset";
import {pictureSrc,pictureSrcSet,placedPicture} from "./picture-places";

export const CART_PHOTO=img["cat-home"];
export const CART_PHOTO_SIZES="(min-width: 1152px) 560px, (min-width: 768px) 50vw, calc(100vw - 2rem)";
/** The guide's figure on the cart, order and thank-you pages: a narrow, tall picture on a soft panel. */
export const CART_FIGURE_SIZES="(max-width: 767px) 90px, 180px";

/**
 * The cart is drawn in the browser (it lives in this browser's storage), so the empty cart's photo, its largest
 * picture, was asked for only after the page had started (4 Dec: 3.2 s late on a phone, cart pages 78 in Lighthouse).
 * This runs in the head: an empty cart asks for the photo at once and marks <html data-cart-empty>, which shows the
 * server-drawn empty cart before any page code runs; a cart with products asks for nothing.
 */
export function cartPhotoPrecheck(market:MarketCode):string{
 const key=JSON.stringify("yawmiyati.cart.v1."+market),file=placedPicture("empty-cart");
 // A picture of our own in this place takes the photo's turn: its AVIF, which a browser without AVIF skips by its type.
 const photo=file?pictureSrc(file).replace(/webp$/,"avif"):CART_PHOTO,srcset=file?pictureSrcSet(file,"avif"):editorialSrcSet(CART_PHOTO);
 return `try{var c=JSON.parse(localStorage.getItem(${key})||"null");if(!c||!c.lines||!c.lines.length){document.documentElement.setAttribute("data-cart-empty","");var l=document.createElement("link");l.rel="preload";l.setAttribute("as","image");${file?`l.type="image/avif";`:""}l.href=${JSON.stringify(photo)};`
  +(srcset?`l.setAttribute("imagesrcset",${JSON.stringify(srcset)});l.setAttribute("imagesizes",${JSON.stringify(file?CART_FIGURE_SIZES:CART_PHOTO_SIZES)});`:"")
  +`l.setAttribute("fetchpriority","high");l.setAttribute("data-cart-photo","");document.head.appendChild(l);}}catch(e){}`;
}
