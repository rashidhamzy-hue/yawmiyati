// The owner's page "Analytics" (27 Dec 2026, docs/handoff/ADMIN-PAGES-2026-12-27.md): what to do now, and the counts behind it.
import { createFileRoute } from "@tanstack/react-router";
import { BRAND } from "@/lib/brand";
import { pageRobots } from "@/lib/seo/indexing";
import { OwnerAnalytics } from "@/components/owner/OwnerAnalytics";
import { OwnerShell } from "@/components/owner/OwnerShell";

export const Route = createFileRoute("/admin_/analytics")({
  head: () => ({ meta: [{ title: BRAND.nameLatin + " | Owner, analytics" }, { name: "robots", content: pageRobots("/admin/analytics") }] }),
  component: () => <OwnerShell page="analytics">{(p) => <OwnerAnalytics {...p} />}</OwnerShell>,
});
