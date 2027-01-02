// The owner's customer page (31 Dec 2026, docs/handoff/CUSTOMER-DATA.md): one customer at a time, by her phone or an order number. Opened from "Orders".
import { createFileRoute } from "@tanstack/react-router";
import { BRAND } from "@/lib/brand";
import { pageRobots } from "@/lib/seo/indexing";
import { OwnerCustomer } from "@/components/owner/OwnerCustomer";
import { OwnerShell } from "@/components/owner/OwnerShell";

export const Route = createFileRoute("/admin_/customers")({
  head: () => ({ meta: [{ title: BRAND.nameLatin + " | Owner, a customer" }, { name: "robots", content: pageRobots("/admin/customers") }] }),
  component: () => <OwnerShell page="customers">{(p) => <OwnerCustomer {...p} />}</OwnerShell>,
});
