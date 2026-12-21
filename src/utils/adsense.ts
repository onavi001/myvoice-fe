import { isWebPlatform } from "./platform";

export const ADSENSE_PUBLISHER = "ca-pub-9321092696086358";

/**
 * Carga AdSense solo en la web. Antes iba en index.html, que también se empaqueta en la app de Android: la app
 * ya no muestra anuncios y AdSense no debe ejecutarse dentro de un WebView.
 */
export function loadAdSenseOnWeb(): void {
  if (!isWebPlatform()) return;
  if (document.querySelector('script[src*="adsbygoogle.js"]')) return;
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_PUBLISHER}`;
  script.crossOrigin = "anonymous";
  document.head.appendChild(script);
}
