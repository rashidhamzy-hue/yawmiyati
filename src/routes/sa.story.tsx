import {shareMeta} from "@/lib/seo/share-meta";
import {sharedPageLinks} from "@/lib/seo/site";
import {createFileRoute} from "@tanstack/react-router";
import {StoreStoryPage} from "@/components/store/StoreStoryPage";
import {storyPageMetadata} from "@/lib/store/store-page-metadata";
export const Route=createFileRoute("/sa/story")({
 head:()=>{const m=storyPageMetadata("sa");return {links:sharedPageLinks("sa","/story"),meta:shareMeta("sa",m,"/story")};},
 component:()=> <StoreStoryPage market="sa"/>
});
