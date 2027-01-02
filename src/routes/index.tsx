import { pageRobots } from "@/lib/seo/indexing";
import { createFileRoute } from "@tanstack/react-router";
import { StoreChooser } from "@/components/store/StoreChooser";
import { lastStorePrecheck } from "@/lib/store/chosen-store";
import { MARKET_CODES, SITE_ORIGIN, marketUrl } from "@/lib/seo/site";
import { markets } from "@/lib/store/markets";
import { chromeCopy } from "@/lib/store/chrome-copy";
import { SHARE_PICTURE } from "@/lib/seo/share-meta";

// The root is the store chooser. Visitors from our five countries never see it: the Worker sends them to their
// own store first (src/lib/store/visitor-country.ts); everyone else, unknown countries and search engines land here.
export const Route = createFileRoute("/")({
  component: StoreChooser,
  head: () => ({
    scripts: [{ children: lastStorePrecheck }],
    meta: [
      { title: chromeCopy("sa").brand + " — " + chromeCopy("sa").chooserHeadline },
      { name: "description", content: chromeCopy("sa").chooserLead },
      { property: "og:title", content: chromeCopy("sa").brand + " — " + chromeCopy("sa").chooserHeadline },
      { property: "og:description", content: chromeCopy("sa").chooserLead },
      { property: "og:type", content: "website" },
      { property: "og:image", content: SHARE_PICTURE },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: SHARE_PICTURE },
      { name: "robots", content: pageRobots("/") },
    ],
    links: [
      { rel: "canonical", href: SITE_ORIGIN + "/" },
      ...MARKET_CODES.map((m) => ({ rel: "alternate", hrefLang: markets[m].locale, href: marketUrl(m) })),
      { rel: "alternate", hrefLang: "x-default", href: SITE_ORIGIN + "/" },
    ],
  }),
});
