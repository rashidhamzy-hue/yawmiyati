import { describe,it,expect } from "vitest";
import { createHmac } from "node:crypto";
import { verifyWooWebhook } from "../lib/store/webhook.server";
import { compareOrderSnapshots } from "../lib/store/reconciliation";
describe("commerce safeguards",()=>{
 it("verifies raw bytes and rejects tampering",()=>{
  const body=Buffer.from('{"id":1}');
  const sig=createHmac("sha256","test").update(body).digest("base64");
  expect(verifyWooWebhook(body,sig,"test")).toBe(true);
  expect(verifyWooWebhook(Buffer.from('{"id":2}'),sig,"test")).toBe(false);
  expect(verifyWooWebhook(body,sig,"wrong")).toBe(false);
 });
 it("reports discrepancies without changing orders",()=>{
  expect(compareOrderSnapshots([{id:"1",status:"pending"},{id:"2",status:"pending"}],[{id:"1",status:"accepted"},{id:"3",status:"unknown"}])).toEqual([{id:"1",kind:"status_mismatch"},{id:"2",kind:"missing_remote"},{id:"3",kind:"unmapped_remote"}]);
 });
});
