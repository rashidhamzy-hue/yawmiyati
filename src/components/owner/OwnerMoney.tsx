// The owner's Money page (/admin/money, 30 Dec 2026): what Taager owes and what came, in US dollars, for all stores and for each one.
import { useMemo } from "react";
import { ownerPagesClient } from "@/lib/store/owner-pages-client";
import { Part } from "@/components/owner/owner-parts";
import { DeskFigures, DeskMoney, useDesk } from "@/components/owner/OwnerDesk";
import type { OwnerPageProps } from "@/components/owner/OwnerShell";

export function OwnerMoney({ origin, publicKey, token }: OwnerPageProps) {
  const pages = useMemo(() => ownerPagesClient(origin, publicKey, token), [origin, publicKey, token]);
  const [desk, readDesk] = useDesk(pages);
  return <div className="space-y-3" data-owner-money="">
    <h1 className="text-xl font-extrabold">Money</h1>
    <Part><DeskFigures desk={desk} /></Part>
    <Part><DeskMoney desk={desk} pages={pages} reload={readDesk} /></Part>
  </div>;
}
