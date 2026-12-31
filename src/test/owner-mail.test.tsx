import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CaseMail, MailCard } from "../components/owner/OwnerMail";
import { openCard } from "./helpers/setting-card";
import { OwnerPageError, type CaseMails, type MailSettings, type OwnerPages } from "../lib/store/owner-pages-client";
import { render as message, type Item } from "../../supabase/functions/_shared/channel/messages";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const at = "2026-12-31T08:00:00Z", TEXT = "أهلًا بك،\n\nأحتاج إلى رقم الطلب.";
const mails = (x: Partial<CaseMails> = {}): CaseMails => ({ sending: true, mails: [{ id: "m", at, failed: false, attachments: 2, can_reply: true, emptied: false, from: "someone@gmail.example", name: null, subject: "طلبي", text: "<b>وين طلبي؟</b>", cut: false, hidden: false }], replies: [{ id: "r", rev: 3, state: "draft", at, text: TEXT }], ...x });
const pages = (x: Partial<Record<keyof OwnerPages, unknown>>) => x as unknown as OwnerPages;

describe("an e-mail inside its case", () => {
  it("the question shows the text that will be sent, and only a yes sends exactly that revision", async () => {
    const mailAnswer = vi.fn(async () => ({ done: true })), done = vi.fn(async () => undefined), confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<CaseMail id="SA-C100001" pages={pages({ mailCase: async () => mails(), mailAnswer })} done={done} />);
    fireEvent.click(await screen.findByRole("button", { name: "Send" })); expect(confirm.mock.calls[0]![0]).toContain(TEXT); expect(mailAnswer).not.toHaveBeenCalled();
    expect(screen.getByText("<b>وين طلبي؟</b>")).toBeInTheDocument(); expect(screen.getByText(/2 attachments, see Gmail/)).toBeInTheDocument();
    confirm.mockReturnValue(true); const send = screen.getByRole("button", { name: "Send" }); fireEvent.click(send); fireEvent.click(send); await waitFor(() => expect(done).toHaveBeenCalled()); expect(mailAnswer.mock.calls).toEqual([["r", 3, "send", undefined]]);
  });
  it("Change saves my words and sends nothing", async () => {
    const mailAnswer = vi.fn(async () => ({ done: true, rev: 4 })), done = vi.fn(async () => undefined);
    render(<CaseMail id="SA-C100001" pages={pages({ mailCase: async () => mails(), mailAnswer })} done={done} />);
    fireEvent.click(await screen.findByRole("button", { name: "Change" })); fireEvent.change(screen.getByLabelText("Your answer"), { target: { value: "كلماتي" } }); fireEvent.click(screen.getByRole("button", { name: "Save the new text" }));
    await waitFor(() => expect(mailAnswer).toHaveBeenCalledWith("r", 3, "change", "كلماتي")); expect(done).not.toHaveBeenCalled();
  });
  it("says a failed check, an emptied e-mail, a refused step and a read that failed in plain words", async () => {
    render(<CaseMail id="a" pages={pages({ mailCase: async () => mails({ sending: false, mails: [{ ...mails().mails[0]!, failed: true }] }), mailAnswer: async () => ({ done: false, why: "mail_off" }) })} done={async () => undefined} />);
    expect(await screen.findByText(/Sender check failed/)).toBeInTheDocument(); vi.spyOn(window, "confirm").mockReturnValue(true); fireEvent.click(screen.getByRole("button", { name: "Send" })); expect(await screen.findByText(/Sending e-mails is switched off/)).toBeInTheDocument(); cleanup();
    render(<CaseMail id="b" pages={pages({ mailCase: async () => mails({ mails: [{ ...mails().mails[0]!, emptied: true, text: null, from: null, subject: null }], replies: [] }) })} done={async () => undefined} />); expect(await screen.findByText(/emptied after 90 days/)).toBeInTheDocument(); cleanup();
    render(<CaseMail id="c" pages={pages({ mailCase: async () => { throw Error("x"); } })} done={async () => undefined} />); expect(await screen.findByText(/It is in Gmail/)).toBeInTheDocument();
  });
});
describe("E-mails to the store, in Settings", () => {
  const off: MailSettings = { receive: false, sending: false, paid: false, limit: 100, answers: 0, week: {}, ready: true };
  it("asks before a switch goes on, not before it goes off", async () => {
    const mailSettings = vi.fn(async (set?: object) => ({ ...off, ...set })), confirm = vi.spyOn(window, "confirm").mockReturnValue(false); render(<MailCard pages={pages({ mailSettings })} />); await screen.findByText("E-mails only go to your Gmail."); await openCard("mail");
    const button = () => document.querySelector<HTMLButtonElement>("[data-mail-switch=receive] button")!; fireEvent.click(button()); expect(mailSettings).toHaveBeenCalledTimes(1); confirm.mockReturnValue(true); fireEvent.click(button()); await screen.findByText(/become cases\. Sending is off/); confirm.mockClear(); fireEvent.click(button()); await screen.findByText("E-mails only go to your Gmail."); expect(confirm).not.toHaveBeenCalled();
  });
  it("before the database update it says so, and without the key nothing can be switched on", async () => {
    render(<MailCard pages={pages({ mailSettings: async () => { throw new OwnerPageError("not_ready", "x"); } })} />); expect(await screen.findByText(/^Available after/)).toBeInTheDocument(); cleanup();
    render(<MailCard pages={pages({ mailSettings: async () => ({ ...off, ready: false }) })} />); await screen.findByText("E-mails only go to your Gmail."); await openCard("mail"); for (const b of document.querySelectorAll<HTMLButtonElement>("[data-mail-switch] button")) expect(b).toBeDisabled();
  });
});
describe("in Telegram", () => {
  const card = { case: "SA-C100001", store: "sa", kind: "other", title: "Question", todo: "Answer.", source: "customer", state: "open", opened_at: at, due_at: at, late: false, told: 1 }, buttons = { token: "a".repeat(24), choices: [{ key: "send", label: "Send" }, { key: "none", label: "No answer needed" }] };
  const item = (view: Item["view"]): Item => ({ id: 1, via: "telegram", kind: "case", store: "sa", payload: card, chat: 1, buttons, view } as unknown as Item);
  const view = { text: "Drafted answer\nYour refund is approved <b>x</b>", from: "so•••@x.example", subject: "", failed: false, attachments: 0, draft: TEXT, readable: true };
  it("buttons that send never stand under a message that does not show the text", () => { expect(message(item(view)).buttons).toHaveLength(2); for (const v of [null, { ...view, draft: null }]) expect(message(item(v)).buttons).toBeUndefined(); });
  it("a line of the e-mail can never look like a line of ours", () => { const t = message(item(view)).text; expect(t).toContain("│ Drafted answer\n│ Your refund is approved &lt;b&gt;x&lt;/b&gt;"); expect(t.match(/^<b>Drafted answer<\/b>$/gm)).toHaveLength(1); });
});
