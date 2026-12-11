#!/usr/bin/env bun
// Session 13b: runs the page-integrity checks over the exported data (workflow "Integrity export", branch brain-session,
// integrity/<store>.json). Usage: bun scripts/integrity-pages.ts <folder with the json files> [store ...]
import { readFileSync } from "node:fs";
import { feminineOnPage, numbersNotInSupplierData } from "../supabase/functions/_shared/learn/page-integrity.ts";
const [dir, ...only] = process.argv.slice(2);
for (const store of only.length ? only : ["sa", "ae", "om", "eg", "iq"]) {
  const d = JSON.parse(readFileSync(`${dir}/${store}.json`, "utf8"));
  let shown = 0, withFigure = 0, withFeminine = 0; const rows: string[] = [];
  for (const l of d.listings) {
    if (!l.shown || !l.page) continue; shown++;
    const nums = numbersNotInSupplierData(l.page, { name: l.tname, description: l.tdesc, specifications: l.tspecs, how_to_use: l.thow, attributes: l.tattrs });
    const fem = feminineOnPage(l.page);
    if (nums.length) { withFigure++; rows.push(`${l.id}\tfigures\t${nums.map((n) => `${n.figure} (${n.field})`).join(", ")}\t${l.title}`); }
    if (fem.length) { withFeminine++; rows.push(`${l.id}\tfeminine\t${fem.map((n) => `${n.word} (${n.field})`).join(", ")}\t${l.title}`); }
  }
  console.log(`# ${store}: ${shown} shown pages, ${withFigure} with a figure Taager does not give, ${withFeminine} with a feminine form`);
  for (const r of rows) console.log(store + "\t" + r);
}
