// A link between the owner's pages: the page changes without loading the whole site again (and without asking for the session again). Anything a plain
// link does still works: a new tab, a copied address, an anchor; where there is no router (tests) it simply is a plain link.
import { useRouter } from "@tanstack/react-router";
import type { AnchorHTMLAttributes, MouseEvent, ReactNode } from "react";

export function PageLink({ href, onClick, children, ...rest }: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { href: string; children: ReactNode; [data: `data-${string}`]: string }) {
  const router = useRouter({ warn: false }) as ReturnType<typeof useRouter> | null | undefined;
  const press = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (!router?.history || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault(); router.history.push(href);
    // The same page: only the anchor changed, and the browser does not tell the page by itself.
    if (href.includes("#")) setTimeout(() => window.dispatchEvent(new HashChangeEvent("hashchange")), 0);
  };
  return <a href={href} onClick={press} {...rest}>{children}</a>;
}
