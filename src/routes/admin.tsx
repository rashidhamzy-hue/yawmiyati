// The owner's page "Home" (26 Dec 2026; the menu of six pages since 30 Dec): what needs the owner now, in plain English and US dollars.
// Orders, Products, Analytics, Money and Settings are beside it (admin_.*.tsx). The older, longer page is kept unlinked at
// /admin/details (src/routes/admin_.details.tsx) behind the same sign-in.
import { createFileRoute } from "@tanstack/react-router";
import { BRAND } from "@/lib/brand";
import { pageRobots } from "@/lib/seo/indexing";
import { OwnerShell } from "@/components/owner/OwnerShell";
import { OwnerSimple } from "@/components/owner/OwnerSimple";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: BRAND.nameLatin + " | Owner" }, { name: "robots", content: pageRobots("/admin") }] }),
  component: () => <OwnerShell page="home">{(p) => <OwnerSimple {...p} />}</OwnerShell>,
});
