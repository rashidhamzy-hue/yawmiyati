/**
 * A tap before the page's code has arrived (30 Dec 2026). The server draws the page at once, but a button works only when its code is there: on
 * a 4G phone some seconds later, and an advertisement's visitor presses «اطلب الآن» straight away. That press did nothing. This script in the head
 * remembers the last button pressed too early, shows that it was heard, and presses it again as soon as it can answer (React has then put its own
 * mark on the button; without that mark nothing is ever pressed). After 20 seconds, or when the button is gone, the tap is forgotten.
 * Never the button that sends an order: only her own finger presses that one. Links work without any of this.
 */
export const EARLY_TAP_SCRIPT=`(function(){var held=null,since=0,timer=0;function works(b){for(var k in b)if(k.indexOf("__reactProps")===0)return true;return false}`
 +`function drop(){if(held)held.removeAttribute("data-early-tap");held=null;clearInterval(timer);timer=0}`
 +`function look(){var b=held;if(!b)return;if(!b.isConnected||Date.now()-since>20000){drop();return}if(works(b)){drop();b.click()}}`
 +`document.addEventListener("click",function(e){var b=e.target&&e.target.closest&&e.target.closest("button");if(!b||b.disabled||works(b)||b.type==="submit"||b.hasAttribute("data-submit-order"))return;`
 +`drop();held=b;since=Date.now();b.setAttribute("data-early-tap","");timer=setInterval(look,80)},true)})();`;
