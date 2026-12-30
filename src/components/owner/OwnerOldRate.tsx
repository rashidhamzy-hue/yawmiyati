// One line on Home when a dollar rate was read more than 14 days ago (owner, 30 Dec 2026; docs/handoff/DOLLAR-RATE.md). Never a Telegram message.
import { useEffect, useState } from "react";
import type { OwnerPages } from "@/lib/store/owner-pages-client";
import { STORE_NAME } from "@/lib/store/owner-simple";

export function OwnerOldRate({ pages }: { pages: OwnerPages }) {
  const [old, setOld] = useState<string[]>([]);
  useEffect(() => { let alive = true; pages.rates().then((r) => { if (alive && Array.isArray(r)) setOld(r.filter((x) => x.old).map((x) => STORE_NAME[x.store])); }).catch(() => undefined); return () => { alive = false; }; }, [pages]);
  if (!old.length) return null;
  const names = old.length === 5 ? "all five stores" : old.length === 1 ? old[0] : old.slice(0, -1).join(", ") + " and " + old.at(-1);
  return <p className="px-1 text-sm text-muted-foreground" data-old-rate="">The dollar rate of {names} is more than 14 days old. <a href="/admin/settings#rates" className="font-semibold text-primary underline">Change it in Settings</a>.</p>;
}
