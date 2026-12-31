// What the function uses of the helper (scripts/mail/helper-entry.ts). The types are checked against the helper itself in src/test/mail-helper.test.ts.
export type Voice = "sa" | "ae" | "om" | "eg" | "iq" | "std" | "en";
export type Market = "sa" | "ae" | "om" | "eg" | "iq";
export type Topic = "late" | "damaged" | "wrong" | "missing_item" | "lost_parcel" | "cancel" | "change" | "return" | "refund" | "call_again" | "warranty" | "person" | "complaint" | "other" | "status";
export type Support = {
  askOrder: (example: string) => string; needPhone: string; needOrder: string; status: Record<string, (order: string, day: string) => string>; sorry: string; angry: string; safety: string; noHour: string; notYours: string; cannot: string; card: string; howToOrder: string; bot: string;
  ask: Record<"damaged" | "wrong" | "missing_item" | "change" | "return" | "refund" | "warranty" | "other", string>;
  next: Record<"cancel" | "cancelShipped" | "change" | "call_again" | "late" | "lost_parcel" | "product" | "refund" | "other", string>;
};
export type Talk = { warrantyAnswer: string; originalAnswer: string; cancelAnswer: string; discountAnswer: string; quantityAnswer: string; callAnswer: string; openParcel: string; dontKnow: string };
export type Service = { payment: string; shipping: string; delivery: string; returns: string; tracking: string; orderNote: string; paused: string; preCheckoutNotice: string };
export const mailHelper: {
  dialectOf: (market: Market, voice: Voice) => { support: Support; talk: Talk };
  askedIn: (typed: string, market: Market) => Voice | null;
  spokenService: (market: Market, voice: Voice) => Service;
  heard: (question: string) => { topic: Topic | null; rude: boolean; hazard: boolean };
  guarded: (folded: string) => "no" | "person" | null;
  understood: (question: string) => string;
  latinKind: (question: string) => "english" | "franco" | "unclear" | null;
  orderNumberExample: (market: Market) => string;
  phoneExample: (market: Market) => string;
};
