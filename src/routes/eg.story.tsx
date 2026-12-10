import {shareMeta} from "@/lib/seo/share-meta";
import {sharedPageLinks} from "@/lib/seo/site";
import {createFileRoute} from "@tanstack/react-router";
import {StoreStoryPage} from "@/components/store/StoreStoryPage";
import {storyPageMetadata} from "@/lib/store/store-page-metadata";
export const Route=createFileRoute("/eg/story")({
 head:()=>{const m=storyPageMetadata("eg");return {links:sharedPageLinks("eg","/story"),meta:shareMeta("eg",m,"/story")};},
 component:()=> <StoreStoryPage market="eg"/>
});
