// THE BRAND: the one place that says what the store is called, where it lives and how it looks from outside.
//
// A rename is: (1) edit the CONFIG block below; (2) replace the logo files listed in `assets`;
// (3) read the phrases `bun scripts/check-brand.ts --phrases` prints (Arabic grammar around a new name);
// (4) do the things no file can do: docs/handoff/BRAND-RENAME.md lists them (domain, DNS, connector sites, ad accounts…).
//
// This file is read by the storefront (through src/lib/brand.ts) and by the Supabase edge functions (Deno), so it
// imports nothing and uses no runtime API. `scripts/check-brand.ts --check` fails when the name, the Latin name or the
// domain is written as a literal anywhere else in the code that customers, search engines or the owner read.

/** A social account. Empty today: nothing is rendered and nothing is sent to search engines until one is added. */
export type SocialNetwork = "instagram" | "tiktok" | "snapchat" | "facebook" | "x" | "youtube" | "whatsapp";
export type SocialLink = {
  network: SocialNetwork;
  /** The account's full https address. */
  url: string;
  /** What a screen reader says and what the footer link reads, in Arabic: «إنستغرام». */
  label: string;
};
type StoreCode = "sa" | "ae" | "om" | "eg" | "iq";

/** THE CONFIGURATION. Everything below this block is derived from it. */
const CONFIG = {
  /** The name customers read, in Arabic. */
  nameAr: "يومياتي",
  /** The name in Latin letters: Organization `alternateName`, llms.txt, robots.txt, the owner pages, AI prompts. */
  nameLatin: "Yawmiyati",
  /** The wordmark is text, not a picture: the name set in the heading font, followed by this mark (a full stop). "" removes the mark. */
  wordmarkMark: ".",
  /** The bare domain. The origin (https://…), the www host and the staging host are derived from it below. */
  domain: "yawmiyati.shop",
  /** Other domains the brand owns. Any host under them counts as the real store (the sample catalogue never opens there). */
  otherDomains: ["yawmiyati.com"] as string[],
  /**
   * The domain of the five hidden order sites (ops-sa.<this>, ops-ae.<this>…). They are separate WordPress sites: after a
   * rename they keep working on the old domain. Change this only once the sites themselves have moved (BRAND-RENAME.md).
   */
  connectorDomain: "yawmiyati.shop",
  /** The slogan: the store chooser's headline and the root page's title («يومياتي — …»). It plays on «يوم»: reread it on a rename. */
  slogan: "تفاصيل صغيرة تجمّل يومك",
  /** One-sentence description for search results and share cards of pages without their own. `name` is nameAr. */
  description: (name: string): string => name + ": متجر للبيت والمطبخ والعناية لكل العائلة، والدفع نقدًا عند الاستلام.",
  /** The same, in English, for llms.txt (AI search). `name` is nameLatin. */
  descriptionEn: (name: string): string =>
    name + " is an Arabic online lifestyle store for home, kitchen and coffee, cleaning, home appliances, beauty and personal care for women and men, mother and kids, wellness and smart organizing. It sells no fashion. It runs one store per country — Saudi Arabia, United Arab Emirates, Oman, Egypt and Iraq — with local prices, local delivery fees and cash on delivery.",
  /**
   * Logo and icon files, all in `public/`. The mark is drawn (the first letter on the brand colour); on a rename replace
   * each file with the same name, size and format (docs/handoff/BRAND-RENAME.md, step 2).
   */
  assets: {
    /** SVG, square viewBox (512×512): browser tab. */
    faviconSvg: "/favicon.svg",
    /** ICO holding 16, 32 and 48 px: old browsers. */
    faviconIco: "/favicon.ico",
    /** PNG 180×180, no transparency: iPhone home screen. */
    appleTouchIcon: "/apple-touch-icon.png",
    /** PNG 192×192 and 512×512: Android home screen (listed in the manifest). */
    icon192: "/icon-192.png",
    icon512: "/icon-512.png",
    /** Written from this file by `bun scripts/check-brand.ts --write`; never edited by hand. */
    manifest: "/site.webmanifest",
  },
  /** The manifest's colours (hex, because a manifest cannot read CSS tokens): --primary and --background of src/styles.css. */
  themeColor: "#a53458",
  backgroundColor: "#fbf9f5",
  /** Social accounts. When filled: a row of links in the footer and `sameAs` in the Organization structured data. */
  social: [] as SocialLink[],
  /** Support WhatsApp number per store (digits only, with country code), or null. None exists yet: do not invent one. */
  supportWhatsapp: { sa: null, ae: null, om: null, eg: null, iq: null } as Record<StoreCode, string | null>,
};

export type Brand = typeof CONFIG;
const STORES: readonly StoreCode[] = ["sa", "ae", "om", "eg", "iq"];

/**
 * Everything the code reads, derived from one configuration. Never edit: change CONFIG above.
 * (A function, so that the test of a rename can build the same things from another name: src/test/brand-config.test.ts.)
 */
export function brandFrom(brand: Brand) {
  const origin = "https://" + brand.domain, wwwHost = "www." + brand.domain;
  return {
    BRAND: brand,
    /** https://yawmiyati.shop: canonical addresses, sitemaps, feeds, structured data, product links on WhatsApp. */
    BRAND_ORIGIN: origin,
    /** The hosts that are the real store (indexing, monitoring, the www redirect). */
    BRAND_WWW_HOST: wwwHost,
    BRAND_HOSTS: [brand.domain, wwwHost] as readonly string[],
    /** Browser origins the owner endpoints accept by default: the store, www and the staging host. */
    BRAND_OWNER_ORIGINS: [origin, "https://" + wwwHost, "https://staging." + brand.domain] as readonly string[],
    /** "Yawmiyati (يومياتي)": how documents for machines and for the page writer introduce the store. */
    BRAND_BOTH: brand.nameLatin + " (" + brand.nameAr + ")",
    /** The assistant's name: «مساعدة يومياتي». «مساعدة» is "help", so it agrees with nothing in the name. */
    BRAND_ASSISTANT: "مساعدة " + brand.nameAr,
    /** The store of one country: «يومياتي السعودية». A proper name followed by the country; no article, no agreement. */
    brandStore: (country: string): string => brand.nameAr + " " + country,
    /** True for the store's domain, the other domains the brand owns and every name under them. `host` is lowercase. */
    brandHost: (host: string): boolean => [brand.domain, ...brand.otherDomains].some((d) => host === d || host.endsWith("." + d)),
    /** True for the origin of one of the five hidden order sites: https://ops-<store>.<connectorDomain>. */
    brandConnectorOrigin: (o: string): boolean => STORES.some((cc) => o === "https://ops-" + cc + "." + brand.connectorDomain),
    /** Social addresses for structured data (`sameAs`): https only, in the order written above. */
    brandSameAs: (): string[] => brand.social.map((s) => s.url).filter((u) => /^https:\/\/\S+$/.test(u)),
    /** The manifest's content (scripts/check-brand.ts writes and checks public/site.webmanifest with it). */
    brandManifest: (): string => JSON.stringify({
      name: brand.nameAr, short_name: brand.nameAr, lang: "ar", dir: "rtl", start_url: "/", display: "browser",
      background_color: brand.backgroundColor, theme_color: brand.themeColor,
      icons: [
        { src: brand.assets.icon192, sizes: "192x192", type: "image/png" },
        { src: brand.assets.icon512, sizes: "512x512", type: "image/png" },
        { src: brand.assets.faviconSvg, sizes: "any", type: "image/svg+xml" },
      ],
    }, null, 2) + "\n",
  };
}
export const {
  BRAND, BRAND_ORIGIN, BRAND_WWW_HOST, BRAND_HOSTS, BRAND_OWNER_ORIGINS, BRAND_BOTH, BRAND_ASSISTANT,
  brandStore, brandHost, brandConnectorOrigin, brandSameAs, brandManifest,
} = brandFrom(CONFIG);
