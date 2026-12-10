import {shareMeta} from "@/lib/seo/share-meta";
import {sharedPageLinks} from "@/lib/seo/site";
import {createFileRoute} from "@tanstack/react-router";
import {StoreStoryPage} from "@/components/store/StoreStoryPage";
import {storyPageMetadata} from "@/lib/store/store-page-metadata";
export const Route=createFileRoute("/iq/story")({
 head:()=>{const m=storyPageMetadata("iq");return {links:sharedPageLinks("iq","/story"),meta:shareMeta("iq",m,"/story")};},
 component:()=> <StoreStoryPage market="iq"/>
});
