import "@testing-library/jest-dom/vitest";

Object.defineProperty(window, "scrollTo", {
  writable: true,
  value: () => {},
});

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
  }),
});

// Unit tests never touch the network. A test that needs an answer stubs fetch itself (vi.stubGlobal) or passes its own
// `request`. Before this guard, a page test that mocked one client but not another called the real staging owner
// functions with a made-up token (the 401s of 30 Nov 08:25 and 08:30 UTC, user agent "node").
const networkOff = async (input: unknown) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : ((input as { url?: string })?.url ?? "");
  throw new Error("Unit tests are offline: unstubbed request to " + url);
};
Object.defineProperty(globalThis, "fetch", { writable: true, configurable: true, value: networkOff });
