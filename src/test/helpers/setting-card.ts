import { fireEvent, waitFor } from "@testing-library/react";

/** Open what stands behind "More" (or the card's main button) of one card in Settings. */
export async function openCard(id: string): Promise<HTMLElement> {
  const button = await waitFor(() => { const b = document.querySelector<HTMLButtonElement>(`[data-more-of=${id}]`); if (!b) throw Error(`the card ${id} has nothing to open yet`); return b; });
  if (button.getAttribute("aria-expanded") !== "true") fireEvent.click(button);
  return waitFor(() => { const r = document.querySelector<HTMLElement>(`[data-rest=${id}]`); if (!r) throw Error(`the card ${id} did not open`); return r; });
}
/** The one status word of a card. */
export const cardState = (id: string) => document.querySelector(`[data-setting=${id}] [data-state]`)?.getAttribute("data-state");
