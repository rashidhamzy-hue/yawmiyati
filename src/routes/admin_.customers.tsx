// The owner's Customers page: open cases, one customer at a time (docs/handoff/CUSTOMER-DATA.md), and who is on watch or blocked.
import { createFileRoute } from "@tanstack/react-router";
import { BRAND } from "@/lib/brand";
import { pageRobots } from "@/lib/seo/indexing";
import { OwnerCustomers } from "@/components/owner/OwnerCustomers";
import { OwnerShell } from "@/components/owner/OwnerShell";

export const Route = createFileRoute("/admin_/customers")({
  head: () => ({ meta: [{ title: BRAND.nameLatin + " | Owner, customers" }, { name: "robots", content: pageRobots("/admin/customers") }] }),
  component: () => <OwnerShell page="customers">{(p) => <OwnerCustomers {...p} />}</OwnerShell>,
});
