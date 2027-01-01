/**
 * Copies a short text. Some apps' own browsers refuse the clipboard: there the text on the page is selected and the older command tried.
 * False when neither worked; the text then stays selected, ready for her own "copy".
 */
export async function copyText(text:string,shown:HTMLElement|null=null):Promise<boolean>{
 try{await navigator.clipboard.writeText(text);return true;}catch{/* refused, or an older browser */}
 try{
  const selection=window.getSelection();if(!shown||!selection)return false;
  const range=document.createRange();range.selectNodeContents(shown);selection.removeAllRanges();selection.addRange(range);
  const ok=document.execCommand("copy");if(ok)selection.removeAllRanges();return ok;
 }catch{return false;}
}
