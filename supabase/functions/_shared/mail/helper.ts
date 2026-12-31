// The helper's own words and rules, bundled from the storefront's files (scripts/mail/build.ts). Never write one of them a second time here.
// @ts-types="./helper.gen.d.ts"
import { mailHelper } from "./helper.gen.js";
export type { Market, Service, Support, Talk, Topic, Voice } from "./helper.gen.d.ts";
export const { dialectOf, askedIn, spokenService, heard, guarded, understood, latinKind, orderNumberExample, phoneExample } = mailHelper;
