// The owner's page "Marketing" (session M8): ads, content and links.
import { createFileRoute } from "@tanstack/react-router";
import { BRAND } from "@/lib/brand";
import { pageRobots } from "@/lib/seo/indexing";
import { OwnerMarketing } from "@/components/owner/OwnerMarketing";
import { OwnerShell } from "@/components/owner/OwnerShell";

export const Route = createFileRoute("/admin_/marketing")({
  head: () => ({ meta: [{ title: BRAND.nameLatin + " | Owner, marketing" }, { name: "robots", content: pageRobots("/admin/marketing") }] }),
  component: () => <OwnerShell page="marketing">{(p) => <OwnerMarketing {...p} />}</OwnerShell>,
});
