import {canonicalLink} from "@/lib/seo/site";
import {createFileRoute} from "@tanstack/react-router";
import {StoreInfoPage} from "@/components/store/StoreInfoPage";
import {metaCopy} from "@/lib/store/meta-copy";
export const Route=createFileRoute("/sa/help")({
 head:()=>({links:canonicalLink("sa","/info/help"),meta:[{title:metaCopy("sa").helpTitle},{name:"robots",content:"noindex,nofollow"}]}),
 component:()=> <StoreInfoPage market="sa" topic="help"/>
});
