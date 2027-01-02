// The old address of the owner's page "Insights" (admin_.insights.tsx): it keeps working and shows the same page.
import { createFileRoute } from "@tanstack/react-router";
import { BRAND } from "@/lib/brand";
import { pageRobots } from "@/lib/seo/indexing";
import { OwnerAnalytics } from "@/components/owner/OwnerAnalytics";
import { OwnerShell } from "@/components/owner/OwnerShell";

export const Route = createFileRoute("/admin_/analytics")({
  head: () => ({ meta: [{ title: BRAND.nameLatin + " | Owner, analytics" }, { name: "robots", content: pageRobots("/admin/analytics") }] }),
  component: () => <OwnerShell page="insights">{(p) => <OwnerAnalytics {...p} />}</OwnerShell>,
});
