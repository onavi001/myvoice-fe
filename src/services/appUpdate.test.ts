import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../utils/apiClient", () => ({ apiClient: vi.fn(), setUnauthorizedHandler: () => {} }));
const { openAppStore } = await import("./appUpdate");

const PLAY_URL = "https://play.google.com/store/apps/details?id=com.onavi001.myvoicefit";
const ANDROID_UA = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126 Mobile Safari/537.36";

let open: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.useFakeTimers();
  open = vi.fn();
  vi.stubGlobal("open", open);
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(ANDROID_UA);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

describe("openAppStore", () => {
  it("en Android abre la tienda una sola vez (el WebView abre cada navegación externa como intent)", () => {
    const appendChild = vi.spyOn(document.body, "appendChild");
    openAppStore(PLAY_URL);
    vi.advanceTimersByTime(5000);
    // Un iframe con market:// abría la tienda y, 600 ms después, window.open la abría otra vez.
    expect(appendChild).not.toHaveBeenCalled();
    expect(open).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledWith(PLAY_URL, "_blank", "noopener,noreferrer");
  });

  it("sin URL de tienda usa la ficha de Google Play", () => {
    openAppStore("  ");
    expect(open).toHaveBeenCalledWith(PLAY_URL, "_blank", "noopener,noreferrer");
  });

  it("no abre una URL de tienda que no sea https", () => {
    openAppStore("javascript:alert(1)");
    openAppStore("http://play.google.com/store/apps/details?id=x");
    expect(open.mock.calls.map((c) => c[0])).toEqual([PLAY_URL, PLAY_URL]);
  });

  it("abre la URL https que envía el servidor", () => {
    openAppStore("https://apps.apple.com/app/id123");
    expect(open).toHaveBeenCalledWith("https://apps.apple.com/app/id123", "_blank", "noopener,noreferrer");
  });
});
