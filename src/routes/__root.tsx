import { moveScript } from "@/lib/domain-move";
import { BrandLogo } from "@/components/store/BrandLogo";
import { SHARE_PICTURE } from "@/lib/seo/share-meta";
import {
  Outlet,
  createRootRoute,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import headingFont from "../fonts/heading-arabic.woff2?url";
import textFont from "@fontsource-variable/readex-pro/files/readex-pro-arabic-wght-normal.woff2?url";
import {AnalyticsRoot} from "@/components/analytics/AnalyticsRoot";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { captureError } from "@/lib/monitoring/sentry-client";
import { CONSENT_PRECHECK_SCRIPT } from "@/lib/analytics/analytics";
import { EARLY_TAP_SCRIPT } from "@/lib/store/early-tap";
import { COUNTRY_SLOT_PRECHECK_SCRIPT } from "@/lib/store/visitor-country";
import {chromeCopy,marketFromPath} from "@/lib/store/chrome-copy";
import {pageCopy} from "@/lib/store/page-copy";
import {MARKET_CODES} from "@/lib/seo/site";
import {NOINDEX} from "@/lib/seo/indexing";
import {BRAND} from "@/lib/brand";
import {marketIdentity} from "@/lib/store/market-identity";
import {Flag} from "@/components/store/Flag";
import {RefreshCw} from "lucide-react";
import {loadFreeFrom} from "@/lib/store/page-seed-loader";
import {FreeFromProvider} from "@/lib/store/page-seed";
import {PlacePicture} from "@/components/store/PlacePicture";
import {StoreNotFound} from "@/components/store/StoreNotFound";

function useChrome(){
 const pathname=useRouterState({select:state=>state.location.pathname});
 const market=marketFromPath(pathname);
 return {market,copy:chromeCopy(market)};
}
function NotFoundComponent() {
 const pathname=useRouterState({select:state=>state.location.pathname});
 const {market,copy}=useChrome();
 // An unknown address inside a store keeps the store around it: header, search, the tab bar and the ways onward.
 if(/^\/(?:sa|ae|om|eg|iq)(?:\/|$)/.test(pathname))return <StoreNotFound market={market} kind="page"/>;
 // An address outside every store (/kw, /qa, /bh…) is not a Saudi page: it offers the five stores (13 Dec 2026).
 return <main dir="rtl" data-not-found="site" className="min-h-screen bg-background px-4 py-10 text-foreground sm:py-20">
   <div className="mx-auto max-w-xl text-center">
    <a href="/?choose=1" className="ym-wordmark inline-flex min-h-11 items-center"><BrandLogo slot="wide" name={copy.brand}/></a>
    <div className="ym-card mt-6 px-5 py-9 sm:px-10 sm:py-12">
     <PlacePicture id="not-found" sizes="240px" className="mx-auto mb-5 h-36 w-auto max-w-full object-contain sm:h-44"/>
     <h1 className="ym-h2">{copy.notFoundTitle}</h1>
     <p className="ym-body mt-3">{copy.notFoundBodySite}</p>
     <nav aria-label={copy.chooserStoresLabel} className="mt-6 grid gap-2 sm:grid-cols-2">{MARKET_CODES.map(m=><a key={m} href={"/"+m} className="ym-option justify-start gap-2.5 font-bold sm:first:col-span-2" data-store-link={m}><Flag code={m}/>{marketIdentity[m].name}</a>)}</nav>
    </div>
    <p className="mt-4 text-xs text-muted-foreground">{copy.notFoundBadge}</p>
   </div>
 </main>;
}
function ErrorComponent({error,reset}:ErrorComponentProps){
 const router=useRouter();
 const {market,copy}=useChrome(),home="/"+market;
 useEffect(()=>{reportLovableError(error,{boundary:"tanstack_root_error_component"});captureError(error,{boundary:"tanstack_root_error_component"});},[error]);
 return <main dir="rtl" data-app-error="" className="min-h-screen bg-background px-4 py-10 text-foreground sm:py-20">
  <div className="mx-auto max-w-xl text-center">
   <a href={home} className="ym-wordmark inline-flex min-h-11 items-center"><BrandLogo slot="wide" name={copy.brand}/></a>
   <div className="ym-card mt-6 px-5 py-9 sm:px-10 sm:py-12" role="alert">
    <h1 className="ym-h2">{copy.errorTitle}</h1>
    <p className="ym-body mt-3">{copy.errorBody}</p>
    <div className="mt-7 flex flex-wrap justify-center gap-3"><button type="button" onClick={()=>{router.invalidate();reset();}} className="btn-primary"><RefreshCw className="h-4 w-4" aria-hidden="true"/>{copy.errorRetry}</button><a href={home} className="btn-outline">{copy.errorHome}</a></div>
   </div>
  </div>
 </main>;
}

/** Empty while no move to another domain is under way. */
const MOVE_SCRIPT = moveScript();

export const Route = createRootRoute({
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). The share picture here is on purpose (owner, 31 Dec 2026):
    // a page without a picture of its own (cart, order form, order look-up, 404) shows the store's; a page's own replaces it.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: chromeCopy("sa").brand },
      { name: "description", content: pageCopy("sa").metaDescription },
      // The default of any page that does not state its own (an unknown address, an error): never indexed. A page that
      // may be indexed says so itself through pageRobots (src/lib/seo/indexing.ts), which reads the one switch.
      { name: "robots", content: NOINDEX },
      
      { property: "og:title", content: chromeCopy("sa").brand },
      { property: "og:description", content: pageCopy("sa").metaDescription },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:image", content: SHARE_PICTURE },
      { name: "twitter:image", content: SHARE_PICTURE },
    ],
    scripts: [...(MOVE_SCRIPT ? [{ children: MOVE_SCRIPT }] : []), { children: EARLY_TAP_SCRIPT }, { children: CONSENT_PRECHECK_SCRIPT }, { children: COUNTRY_SLOT_PRECHECK_SCRIPT }],
    links: [
      // The stylesheet is written into the page itself by the server (src/lib/inline-css.ts), so the first paint does not
      // wait for a second request. Only the development server, which has no such step, links the file.
      ...(import.meta.env.DEV ? [{ rel: "stylesheet", href: appCss }] : []),
      // Both Arabic fonts start with the page instead of after the stylesheet is read.
      { rel: "preload", as: "font", type: "font/woff2", href: headingFont, crossOrigin: "anonymous" as const },
      { rel: "preload", as: "font", type: "font/woff2", href: textFont, crossOrigin: "anonymous" as const },
      // The store's own mark, from the brand configuration (6 Dec 2026: the tab showed the old builder's icon): the drawn icon first, the .ico for old browsers.
      { rel: "icon", href: BRAND.assets.faviconSvg, type: "image/svg+xml" },
      { rel: "icon", href: BRAND.assets.faviconIco, sizes: "48x48" },
      { rel: "apple-touch-icon", href: BRAND.assets.appleTouchIcon },
      { rel: "manifest", href: BRAND.assets.manifest },
    ],
  }),
  // The store's free-delivery amount, for the strip and the prices of every page.
  loader: ({ location }) => loadFreeFrom(location.pathname),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const freeFrom = Route.useLoaderData();
  return (
    <FreeFromProvider value={freeFrom}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      {/* Before the page: on a product, set, cart or order page (phones) and on the store chooser the consent question is
          an ordinary block above the page; everywhere else it floats above the bottom edge (AnalyticsRoot.tsx). */}
      <AnalyticsRoot />
      <Outlet />
    </FreeFromProvider>
  );
}
