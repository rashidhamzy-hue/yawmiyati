import {shareMeta} from "@/lib/seo/share-meta";
import {sharedPageLinks} from "@/lib/seo/site";
import {createFileRoute} from "@tanstack/react-router";
import {StoreStoryPage} from "@/components/store/StoreStoryPage";
import {storyPageMetadata} from "@/lib/store/store-page-metadata";
export const Route=createFileRoute("/om/story")({
 head:()=>{const m=storyPageMetadata("om");return {links:sharedPageLinks("om","/story"),meta:shareMeta("om",m,"/story")};},
 component:()=> <StoreStoryPage market="om"/>
});
