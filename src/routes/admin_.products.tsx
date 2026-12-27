// The owner's page "Products" (27 Dec 2026, docs/handoff/ADMIN-PAGES-2026-12-27.md): every product with its price, profit,
// stock and shop price. Read-only: nothing here waits for the owner's approval.
import { createFileRoute } from "@tanstack/react-router";
import { BRAND } from "@/lib/brand";
import { pageRobots } from "@/lib/seo/indexing";
import { OwnerProducts } from "@/components/owner/OwnerProducts";
import { OwnerShell } from "@/components/owner/OwnerShell";

export const Route = createFileRoute("/admin_/products")({
  head: () => ({ meta: [{ title: BRAND.nameLatin + " | Owner, products" }, { name: "robots", content: pageRobots("/admin/products") }] }),
  component: () => <OwnerShell page="products">{(p) => <OwnerProducts {...p} />}</OwnerShell>,
});
