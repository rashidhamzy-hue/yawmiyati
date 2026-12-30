// The owner's page "Money" (30 Dec 2026, docs/handoff/ADMIN-2026-12-30.md): what Taager owes, what came, per store and together.
import { createFileRoute } from "@tanstack/react-router";
import { BRAND } from "@/lib/brand";
import { pageRobots } from "@/lib/seo/indexing";
import { OwnerMoney } from "@/components/owner/OwnerMoney";
import { OwnerShell } from "@/components/owner/OwnerShell";

export const Route = createFileRoute("/admin_/money")({
  head: () => ({ meta: [{ title: BRAND.nameLatin + " | Owner, money" }, { name: "robots", content: pageRobots("/admin/money") }] }),
  component: () => <OwnerShell page="money">{(p) => <OwnerMoney {...p} />}</OwnerShell>,
});
