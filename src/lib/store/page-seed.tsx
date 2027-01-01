import {createContext,useContext,type ReactNode} from "react";
import type {MarketCode} from "./markets";
import {keepCalendar,type CalendarDay} from "./calendar";
import type {PublicListing,PublicProductPage} from "./public-catalog";
import type {StoreOffers} from "./store-offers";
import type {DailyOffers} from "./daily-offers";
import type {SectionCounts,SectionPictures} from "./sections";
import type {SectionPageSeed} from "./section-browse";
import type {SearchView} from "./catalog-views";
import type {SectionGuide} from "./section-guides";

/**
 * What the server already read for this page (session 8). A route's loader reads the public catalogue (and, for the
 * offers page, the approved offers) through the Worker's own copy; the page is then rendered WITH its products, so the
 * first HTML carries them: no skeleton, no jump when they arrive, and the largest picture starts loading at once.
 * In the browser the loader returns null and the hooks read as before. Holds no server code.
 */
/** `sectionPage`: the ONE page of a section that the first HTML shows (16 products) and the section's counts (section-browse.ts); neither the whole catalogue nor the whole section is in the HTML. */
/** `pieces`: on a set page, each piece's approved product page (by listing id), so the set's details are in the first HTML. */
/** `rows` (25 Dec 2026): never the whole catalogue. On the offers page and a set's page: the sets' pieces, the first ready-made sets and the first deals (catalog-views.ts, `offersView`). */
/** `search`: the search page's first answer (the one page of results for the address's `?q=` and `?page=`), with the word and page it answers. */
/** `sectionCounts`: how many products each section holds, so the first HTML lists only sections worth opening (no jump later). */
export type PageSeed={market:MarketCode;sectionCounts?:SectionCounts|null;sectionPictures?:SectionPictures|null;rows?:PublicListing[]|null;homePicks?:PublicListing[]|null;sectionPage?:SectionPageSeed|null;/** The first page of a section: its introduction and three buying questions (section-guides/). */guide?:SectionGuide|null;search?:{q:string;page:number;view:SearchView}|null;offers?:StoreOffers|null;daily?:DailyOffers|null;pieces?:Record<string,PublicProductPage>|null};
const Seed=createContext<PageSeed|null>(null);
export function PageSeedProvider({seed,children}:{seed:PageSeed|null|undefined;children:ReactNode}){return <Seed.Provider value={seed??null}>{children}</Seed.Provider>;}
/** The store's free-delivery amount as the server read it (`threshold`, minor units; null: none, or not read). One per page, from the root route. */
/** `calendar`: the owner's list of dates as the server read it with the same answer, so the first HTML and the browser agree (calendar.ts). */
export type FreeFrom={market:MarketCode;threshold:number|null;calendar?:readonly CalendarDay[]};
const FreeFromSeed=createContext<FreeFrom|null>(null);
export function FreeFromProvider({value,children}:{value:FreeFrom|null|undefined;children:ReactNode}){if(value?.calendar)keepCalendar(value.calendar);return <FreeFromSeed.Provider value={value??null}>{children}</FreeFromSeed.Provider>;}
export function useFreeFrom(market:MarketCode):number|null{const s=useContext(FreeFromSeed);return s&&s.market===market?s.threshold:null;}
export function usePageSeed(market:MarketCode):PageSeed|null{const s=useContext(Seed);return s&&s.market===market?s:null;}
