// The owner's page "Insights" (session M8; "Analytics" before): who came, from where, what they did, and what the Master learned.
import { createFileRoute } from "@tanstack/react-router";
import { BRAND } from "@/lib/brand";
import { pageRobots } from "@/lib/seo/indexing";
import { OwnerAnalytics } from "@/components/owner/OwnerAnalytics";
import { OwnerShell } from "@/components/owner/OwnerShell";

export const Route = createFileRoute("/admin_/insights")({
  head: () => ({ meta: [{ title: BRAND.nameLatin + " | Owner, insights" }, { name: "robots", content: pageRobots("/admin/insights") }] }),
  component: () => <OwnerShell page="insights">{(p) => <OwnerAnalytics {...p} />}</OwnerShell>,
});
