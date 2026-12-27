// The owner's page "Today" (26 Dec 2026): one short screen in plain English and US dollars. Analytics and Products are
// beside it (admin_.analytics.tsx, admin_.products.tsx, 27 Dec 2026). The older, longer page is kept unlinked at
// /admin/details (src/routes/admin_.details.tsx) behind the same sign-in.
import { createFileRoute } from "@tanstack/react-router";
import { BRAND } from "@/lib/brand";
import { pageRobots } from "@/lib/seo/indexing";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { OwnerSimple } from "@/components/owner/OwnerSimple";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: BRAND.nameLatin + " | Owner" }, { name: "robots", content: pageRobots("/admin") }] }),
  component: () => <OwnerShell page="today">{(p) => <OwnerSimple {...p} />}</OwnerShell>,
});
