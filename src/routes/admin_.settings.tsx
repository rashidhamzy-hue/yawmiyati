// The owner's page "Settings" (30 Dec 2026, docs/handoff/ADMIN-2026-12-30.md): every switch, each in its own card.
import { createFileRoute } from "@tanstack/react-router";
import { BRAND } from "@/lib/brand";
import { pageRobots } from "@/lib/seo/indexing";
import { OwnerSettings } from "@/components/owner/OwnerSettings";
import { OwnerShell } from "@/components/owner/OwnerShell";

export const Route = createFileRoute("/admin_/settings")({
  head: () => ({ meta: [{ title: BRAND.nameLatin + " | Owner, settings" }, { name: "robots", content: pageRobots("/admin/settings") }] }),
  component: () => <OwnerShell page="settings">{(p) => <OwnerSettings {...p} />}</OwnerShell>,
});
