import type { MarketCode } from "@/lib/store/markets";

/**
 * Country flag from the MIT-licensed flag-icons set (v7.6.0, copied to /public/flags). SVG rather than emoji: emoji flags do not
 * render on Windows. Decorative: the country's name always sits next to it, so the image has an empty alt.
 */
export function Flag({ code, size = 20, className = "" }: { code: MarketCode; size?: number; className?: string }) {
  return <img src={`/flags/${code}.svg`} alt="" width={size} height={Math.round(size * 0.75)} loading="lazy" decoding="async"
    className={"inline-block shrink-0 rounded-[3px] object-cover ring-1 ring-black/10 " + className} style={{ width: size, height: Math.round(size * 0.75) }} />;
}
