// The owner's page "Orders" (30 Dec 2026, docs/handoff/ADMIN-2026-12-30.md): what waits for a decision, the last 7 days, stock and returns.
import { createFileRoute } from "@tanstack/react-router";
import { BRAND } from "@/lib/brand";
import { pageRobots } from "@/lib/seo/indexing";
import { OwnerOrders } from "@/components/owner/OwnerOrders";
import { OwnerShell } from "@/components/owner/OwnerShell";

export const Route = createFileRoute("/admin_/orders")({
  head: () => ({ meta: [{ title: BRAND.nameLatin + " | Owner, orders" }, { name: "robots", content: pageRobots("/admin/orders") }] }),
  component: () => <OwnerShell page="orders">{(p) => <OwnerOrders {...p} />}</OwnerShell>,
});
