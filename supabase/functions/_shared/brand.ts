// THE BRAND: the one place that says what the store is called, where it lives and how it looks from outside.
//
// A rename is: (1) edit the CONFIG block below (the old name goes into `former`) and run `bun scripts/check-brand.ts --write`;
// (2) replace the logo files listed in `assets`; (3) read the phrases `bun scripts/check-brand.ts --phrases` prints (Arabic grammar around a new name);
// (4) do the things no file can do: docs/handoff/BRAND-RENAME.md lists them (domain, DNS, connector sites, ad accounts…).
//
// This file is read by the storefront (through src/lib/brand.ts) and by the Supabase edge functions (Deno), so it
// imports nothing and uses no runtime API. `scripts/check-brand.ts --check` fails when the name, the Latin name or the
// domain is written as a literal anywhere else in the code that customers, search engines or the owner read.

/** A social account: a round button (SocialButtons.tsx) and `sameAs` in the structured data. An empty list shows nothing. */
export type SocialNetwork = "instagram" | "tiktok" | "snapchat" | "facebook" | "x" | "youtube" | "whatsapp";
export type SocialLink = {
  network: SocialNetwork;
  /** The account's full https address. */
  url: string;
  /** What a screen reader says and what the footer link reads, in Arabic: «إنستغرام». */
  label: string;
};
/** A colour twice: hex for files that cannot read CSS (manifest, the standalone error page), and the value of the CSS token. */
export type BrandColour = { hex: string; css: string };
/** A name the store had before. Texts kept in the database still hold it; `brandText` shows them with today's name. */
export type FormerName = { nameAr: string; nameLatin: string; domain: string };
/**
 * A move to another domain (docs/handoff/DOMAIN-MOVE.md). "off": nothing is different. "answers": the store also opens on `to`, unindexed, and
 * browsers that hold a cart are noted so that it can be taken along. "moved": `to` is the store's address everywhere and the old one redirects to it.
 */
export type DomainMove = { to: string; stage: "off" | "answers" | "moved" };
type StoreCode = "sa" | "ae" | "om" | "eg" | "iq";

/** THE CONFIGURATION. Everything below this block is derived from it. */
const CONFIG = {
  /** The name customers read, in Arabic. */
  nameAr: "سوق هنا",
  /** The name in Latin letters: Organization `alternateName`, llms.txt, robots.txt, the owner pages, AI prompts. */
  nameLatin: "SouqHana",
  /** A mark after the written name (a full stop, say). Empty: the name stands alone (owner, 31 Dec 2026). */
  wordmarkMark: "",
  /** The bare domain. The origin (https://…), the www host and the staging host are derived from it below. */
  domain: "yawmiyati.shop",
  /** THE ONE SETTING of a move to another domain. `domain` above keeps the old address until the move is finished for good. */
  move: { to: "souqhana.com", stage: "moved" } as DomainMove,
  /** Names this store had before, newest first. Empty: it never had another. On a rename today's three values are added here. */
  former: [{ nameAr: "يومياتي", nameLatin: "Yawmiyati", domain: "" }] as FormerName[],
  /** Other domains the brand owns. Any host under them counts as the real store (the sample catalogue never opens there). */
  otherDomains: ["yawmiyati.com"] as string[],
  /**
   * The domain of the five hidden order sites (ops-sa.<this>, ops-ae.<this>…). They are separate WordPress sites: after a
   * rename they keep working on the old domain. Change this only once the sites themselves have moved (BRAND-RENAME.md).
   */
  connectorDomain: "yawmiyati.shop",
  /** The slogan: the store chooser's headline and the root page's title. It plays on the name («هنا» is also "here"): reread it on a rename. */
  slogan: "هنا… السعر أحلى",
  /** The second line, only where offers are shown. */
  offersSlogan: "كل يوم عرض جديد",
  /** The helper's name: the woman in the pictures and the helper are one. `name` is the store's, for a brand whose helper is named after it. */
  assistant: (_name: string): string => "هنا",
  /** The helper's name in Latin letters, for her English answers. */
  assistantLatin: "Hana",
  /** The guide's own name: the woman in the store's pictures, an AI helper who never pretends to be a person. Empty: she speaks without a name. The same as `assistant`. */
  guideName: "هنا",
  /** The address customers may write to: help, privacy and About pages and the footer (StoreEmail.tsx). Empty: none is shown anywhere. */
  contact: "hi@souqhana.com",
  /** One-sentence description for search results and share cards of pages without their own. `name` is nameAr. */
  description: (name: string): string => name + ": متجر للبيت والمطبخ والعناية لكل العائلة، والدفع نقدًا عند الاستلام.",
  /** The same, in English, for llms.txt (AI search). `name` is nameLatin. */
  descriptionEn: (name: string): string =>
    name + " is an Arabic online lifestyle store for home, kitchen and coffee, cleaning, home appliances, beauty and personal care for women and men, mother and kids, wellness, smart organizing, tools and car accessories. It runs one store per country — Saudi Arabia, United Arab Emirates, Oman, Egypt and Iraq — with local prices, local delivery fees and cash on delivery.",
  /**
   * Places for a drawn logo (filled 31 Dec 2026 with the owner's drawings): while `file` is "" the written name above stands in that place. To fill one, put an
   * SVG in `public/` and write its address and its own width and height here (the page keeps its room, so nothing moves).
   * `wide`: one line, the header and the footer. `stacked`: taller, the store chooser. `symbol`: the sign alone, the header of a
   * phone narrower than 360 px. A slot left empty falls back to `wide`, then to the written name.
   */
  logo: {
    wide: { file: "/logo/wide.svg", width: 1406, height: 500 },
    stacked: { file: "/logo/stacked.svg", width: 1006, height: 940 },
    symbol: { file: "/logo/symbol.svg", width: 448, height: 474 },
  },
  /**
   * Logo and icon files, all in `public/`. The mark is the logo's sign; on a rename replace
   * each file with the same name, size and format (docs/handoff/BRAND-RENAME.md, step 2).
   */
  assets: {
    /** SVG, square viewBox: browser tab. */
    faviconSvg: "/favicon.svg",
    /** ICO holding 16, 32 and 48 px: old browsers. */
    faviconIco: "/favicon.ico",
    /** PNG 180×180, no transparency: iPhone home screen. */
    appleTouchIcon: "/apple-touch-icon.png",
    /** PNG 192×192 and 512×512: Android home screen (listed in the manifest). */
    icon192: "/icon-192.png",
    icon512: "/icon-512.png",
    /** JPEG 1200×630: the share picture of every page without one of its own (src/lib/seo/share-meta.ts). */
    share: "/share.jpg",
    /** Written from this file by `bun scripts/check-brand.ts --write`; never edited by hand. */
    manifest: "/site.webmanifest",
  },
  /** The brand's colours. `css` is the token of the same name in src/styles.css (`--write` copies it there, `--check` compares). */
  colours: {
    primary: { hex: "#a53458", css: "oklch(0.5 0.15 5)" },
    "primary-hover": { hex: "#902047", css: "oklch(0.44 0.15 5)" },
    heading: { hex: "#2c3446", css: "oklch(0.326 0.034 266)" },
    wordmark: { hex: "#2c3446", css: "oklch(0.326 0.034 266)" },
    background: { hex: "#fbf9f5", css: "oklch(0.982 0.005 80)" },
    foreground: { hex: "#2c3446", css: "oklch(0.326 0.034 266)" },
    emerald: { hex: "#2f8f6b", css: "oklch(0.584 0.105 164)" },
    rose: { hex: "#e8a3ae", css: "oklch(0.785 0.083 9)" },
    gold: { hex: "#e4ac59", css: "oklch(0.78 0.12 75)" },
  } satisfies Record<string, BrandColour>,
  /** Social accounts, in the order they are shown (owner, 31 Dec 2026). */
  social: [
    { network: "snapchat", url: "https://www.snapchat.com/@souq_hana", label: "سناب شات" },
    { network: "tiktok", url: "https://www.tiktok.com/@souq_hana", label: "تيك توك" },
    { network: "instagram", url: "https://www.instagram.com/souqhana", label: "إنستغرام" },
    { network: "facebook", url: "https://www.facebook.com/souqhanafb", label: "فيسبوك" },
  ] as SocialLink[],
};

export type Brand = typeof CONFIG;
const STORES: readonly StoreCode[] = ["sa", "ae", "om", "eg", "iq"];

/**
 * Everything the code reads, derived from one configuration. Never edit: change CONFIG above.
 * (A function, so that the test of a rename can build the same things from another name: src/test/brand-config.test.ts.)
 */
export function brandFrom(config: Brand) {
  const { move } = config, moving = move.to !== "" && move.stage !== "off", moved = moving && move.stage === "moved", from = config.domain;
  // Moved: the new domain is the store's domain, and the old one is a former one in stored texts.
  const brand: Brand = moved ? { ...config, domain: move.to, former: [{ nameAr: "", nameLatin: "", domain: from }, ...config.former] } : config;
  const both = moving ? [from, move.to] : [brand.domain];
  const origin = "https://" + brand.domain, wwwHost = "www." + brand.domain;
  return {
    BRAND: brand,
    /** https://yawmiyati.shop: canonical addresses, sitemaps, feeds, structured data, product links on WhatsApp. */
    BRAND_ORIGIN: origin,
    /** The hosts that are the real store (indexing, monitoring, the www redirect). */
    BRAND_WWW_HOST: wwwHost,
    BRAND_HOSTS: [brand.domain, wwwHost] as readonly string[],
    /** Browser origins the owner endpoints accept by default: the store, www and the staging host. */
    BRAND_OWNER_ORIGINS: both.flatMap((d) => ["https://" + d, "https://www." + d, "https://staging." + d]) as readonly string[],
    /** The move, as the storefront needs it: which hosts are the old address, and where the new one is. Null while it is off. */
    BRAND_MOVE: moving ? { stage: move.stage, oldHosts: [from, "www." + from] as readonly string[], to: move.to } : null,
    /** "SouqHana (سوق هنا)": how documents for machines and for the page writer introduce the store. */
    BRAND_BOTH: brand.nameLatin + " (" + brand.nameAr + ")",
    /** The helper's name: «هنا». */
    BRAND_ASSISTANT: brand.assistant(brand.nameAr),
    /** A text kept in the database, with today's name: a page written under a former name never shows it (the text itself is not changed). */
    brandText: (text: string): string => brand.former.reduce((t, old) =>
      ([[old.domain, brand.domain], [old.nameAr, brand.nameAr], [old.nameLatin, brand.nameLatin]] as const).reduce((x, [from, to]) => (from ? x.split(from).join(to) : x), t), text),
    /** The store of one country: «سوق هنا السعودية». A proper name followed by the country; no article, no agreement. */
    brandStore: (country: string): string => brand.nameAr + " " + country,
    /** True for the store's domain, the other domains the brand owns and every name under them. `host` is lowercase. */
    brandHost: (host: string): boolean => [...both, ...brand.otherDomains].some((d) => host === d || host.endsWith("." + d)),
    /** True for the origin of one of the five hidden order sites: https://ops-<store>.<connectorDomain>. */
    brandConnectorOrigin: (o: string): boolean => STORES.some((cc) => o === "https://ops-" + cc + "." + brand.connectorDomain),
    /** Social addresses for structured data (`sameAs`): https only, in the order written above. */
    brandSameAs: (): string[] => brand.social.map((s) => s.url).filter((u) => /^https:\/\/\S+$/.test(u)),
    /** The manifest's content (scripts/check-brand.ts writes and checks public/site.webmanifest with it). */
    brandManifest: (): string => JSON.stringify({
      name: brand.nameAr, short_name: brand.nameAr, lang: "ar", dir: "rtl", start_url: "/", display: "browser",
      background_color: brand.colours.background.hex, theme_color: brand.colours.primary.hex,
      icons: [
        { src: brand.assets.icon192, sizes: "192x192", type: "image/png" },
        { src: brand.assets.icon512, sizes: "512x512", type: "image/png" },
        { src: brand.assets.faviconSvg, sizes: "any", type: "image/svg+xml" },
      ],
    }, null, 2) + "\n",
  };
}
export const {
  BRAND, BRAND_ORIGIN, BRAND_WWW_HOST, BRAND_HOSTS, BRAND_OWNER_ORIGINS, BRAND_MOVE, BRAND_BOTH, BRAND_ASSISTANT, brandText,
  brandStore, brandHost, brandConnectorOrigin, brandSameAs, brandManifest,
} = brandFrom(CONFIG);
