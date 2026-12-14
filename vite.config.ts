import { rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

// Interfaz para el manifiesto web
export interface WebManifest {
  name: string;
  short_name: string;
  description: string;
  start_url: string;
  display: "fullscreen" | "standalone" | "minimal-ui" | "browser";
  theme_color: string;
  background_color: string;
  icons: Array<{
    src: string;
    sizes: string;
    type: string;
  }>;
}

// Configuración de la PWA
const pwaOptions: Partial<import("vite-plugin-pwa").VitePWAOptions> = {
  registerType: "autoUpdate",
  includeAssets: ["favicon.ico", "apple-touch-icon.png"],
  manifest: {
    name: "My Voice",
    short_name: "MyVoice",
    description: "Tu aplicación para gestionar rutinas de ejercicio personalizadas",
    theme_color: "#34C759",
    background_color: "#1A1A1A",
    display: "standalone",
    start_url: "/",
    icons: [
      {
        src: "/android-chrome-192x192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/android-chrome-512x512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  } satisfies WebManifest,
  srcDir: "src",
  filename: "sw.ts",
  workbox: {
    // Patrones de archivos estáticos para cachear
    globPatterns: ["**/*.{js,css,html,ico,png,svg}"],
    // Solo cacheamos videos públicos; el resto de /api queda en red.
    runtimeCaching: [
      {
        urlPattern: /\/api\/videos(\?.*)?$/,
        handler: "StaleWhileRevalidate",
        method: "GET",
        options: {
          cacheName: "public-videos-cache",
          expiration: {
            maxEntries: 30,
            maxAgeSeconds: 12 * 60 * 60, // 12h
          },
        },
      },
    ],
  },
};

const isCI = process.env.CI === "true";
const isCapacitorBuild = process.env.CAPACITOR === "true";

/**
 * El material promocional de public/assets/marketing (imágenes y vídeos para redes) no lo usa la app. En la web se
 * sirve aparte, pero en Android se metería entero en el AAB, así que se quita de dist en el build de Capacitor.
 */
const dropMarketingFromNativeBuild: Plugin = {
  name: "drop-marketing-from-native-build",
  apply: "build",
  closeBundle() {
    rmSync(fileURLToPath(new URL("./dist/assets/marketing", import.meta.url)), { recursive: true, force: true });
  },
};

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    ...(!isCI && !isCapacitorBuild ? [VitePWA(pwaOptions)] : []),
    ...(isCapacitorBuild ? [dropMarketingFromNativeBuild] : []),
  ],
  build: {
    outDir: "dist",
    sourcemap: false, // Desactivar sourcemaps en producción
  },
  server: {
    proxy: {
      "/api": {
        target: "http://localhost:4000",
        changeOrigin: true,
        secure: false,
      },
    },
  },
});
