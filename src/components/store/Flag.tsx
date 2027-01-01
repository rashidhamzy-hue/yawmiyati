import type { MarketCode } from "@/lib/store/markets";

/**
 * Country flag from the MIT-licensed flag-icons set (v7.6.0, copied to /public/flags). SVG rather than emoji: emoji flags do not
 * render on Windows. Decorative: the country's name always sits next to it, so the image has an empty alt.
 */
export function Flag({ code, size = 20, className = "" }: { code: MarketCode; size?: number; className?: string }) {
  // One shape everywhere: 4:3, a 2 px corner and a hairline edge so white and pale bands never melt into the page.
  // The colours are the flags' own; the quiet size and edge are what make them sit in a monochrome design.
  const height = Math.round(size * 0.75);
  return <img src={`/flags/${code}.svg`} alt="" width={size} height={height} loading="lazy" decoding="async" fetchPriority="low" data-flag={code}
    className={"inline-block shrink-0 rounded-mark object-cover align-middle ring-1 ring-foreground/15 " + className} style={{ width: size, height }} />;
}
