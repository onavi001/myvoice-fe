import { Capacitor } from "@capacitor/core";

export type ShareLinkResult = "shared" | "copied" | "cancelled" | "failed";

const isCancel = (err: unknown) => {
  const error = err as { name?: string; message?: string } | null;
  return error?.name === "AbortError" || /cancel/i.test(error?.message ?? "");
};

/** Comparte un enlace con el menú del sistema; si no hay, lo copia al portapapeles. */
export async function shareLink(url: string, title: string, text: string): Promise<ShareLinkResult> {
  try {
    if (Capacitor.isNativePlatform()) {
      const { Share } = await import("@capacitor/share");
      await Share.share({ title, text, url, dialogTitle: title });
      return "shared";
    }
    if (typeof navigator.share === "function") {
      await navigator.share({ title, text, url });
      return "shared";
    }
    await navigator.clipboard.writeText(url);
    return "copied";
  } catch (err) {
    return isCancel(err) ? "cancelled" : "failed";
  }
}
