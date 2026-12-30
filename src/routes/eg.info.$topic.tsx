import {shareMeta} from "@/lib/seo/share-meta";
import {infoLinks} from "@/lib/seo/route-head";
import {infoScripts} from "@/lib/seo/info-schema";
import {createFileRoute,notFound} from "@tanstack/react-router";
import {StoreInfoPage,type InfoTopic} from "@/components/store/StoreInfoPage";
import {SHARED_INFO_TOPICS} from "@/lib/seo/site";
const topics:readonly string[]=SHARED_INFO_TOPICS;
import {infoPageMetadata} from "@/lib/store/store-page-metadata";
export const Route=createFileRoute("/eg/info/$topic")({
 // An unknown topic is a real 404 from the server (the check used to run while drawing the page: a 200 with the 404 words).
 loader:({params})=>{if(!topics.includes(params.topic))throw notFound();return null;},
 head:({params})=>{const m=infoPageMetadata("eg",params.topic);return {links:infoLinks("eg",params.topic),scripts:infoScripts("eg",params.topic),meta:shareMeta("eg",m,"/info/"+params.topic)};},
 component:Info
});
function Info(){const {topic}=Route.useParams();if(!topics.includes(topic))throw notFound();return <StoreInfoPage market="eg" topic={topic as InfoTopic}/>;}
