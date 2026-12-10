import {shareMeta} from "@/lib/seo/share-meta";
import {sharedPageLinks} from "@/lib/seo/site";
import {createFileRoute} from "@tanstack/react-router";
import {StoreStoryPage} from "@/components/store/StoreStoryPage";
import {storyPageMetadata} from "@/lib/store/store-page-metadata";
export const Route=createFileRoute("/ae/story")({
 head:()=>{const m=storyPageMetadata("ae");return {links:sharedPageLinks("ae","/story"),meta:shareMeta("ae",m,"/story")};},
 component:()=> <StoreStoryPage market="ae"/>
});
