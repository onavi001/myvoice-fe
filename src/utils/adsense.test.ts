// AdSense es solo para la web: index.html también va dentro de la app de Android.
import { afterEach, describe, expect, it, vi } from "vitest";

let native = false;
vi.mock("@capacitor/core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@capacitor/core")>();
  return { ...actual, Capacitor: { ...actual.Capacitor, isNativePlatform: () => native } };
});

const { loadAdSenseOnWeb, ADSENSE_PUBLISHER } = await import("./adsense");

const adScripts = () => document.querySelectorAll('script[src*="adsbygoogle.js"]');

describe("loadAdSenseOnWeb", () => {
  afterEach(() => {
    adScripts().forEach((s) => s.remove());
    native = false;
  });

  it("en la app nativa no carga AdSense", () => {
    native = true;
    loadAdSenseOnWeb();
    expect(adScripts()).toHaveLength(0);
  });

  it("en la web lo carga una sola vez con el editor de la cuenta", () => {
    loadAdSenseOnWeb();
    loadAdSenseOnWeb();
    const scripts = adScripts();
    expect(scripts).toHaveLength(1);
    const script = scripts[0] as HTMLScriptElement;
    expect(script.src).toBe(
      `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_PUBLISHER}`
    );
    expect(script.async).toBe(true);
    expect(script.crossOrigin).toBe("anonymous");
  });
});
