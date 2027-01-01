import type {PublicCategorySlug} from "../public-catalog";
/** One section of one store. `open`: what it really holds today. `ask`: three questions of advice.ts. `holds`: a word of the titles behind every kind of product `open` names. */
export type StoreGuide={readonly open:string;readonly ask:readonly [string,string,string];readonly holds:readonly string[];/** Only where the section's general advice does not fit the few products of this store. */readonly advice?:string};
export type StoreGuides=Readonly<Record<PublicCategorySlug,StoreGuide>>;
