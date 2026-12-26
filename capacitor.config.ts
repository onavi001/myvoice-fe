import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.onavi001.myvoicefit",
  appName: "My Voice",
  webDir: "dist",
  server: {
    androidScheme: "https",
  },
  plugins: {
    // Solo "Continuar con Google": sin los SDK de Facebook, Apple ni X en el APK.
    SocialLogin: {
      providers: { google: true, facebook: false, apple: false, twitter: false },
    },
  },
};

export default config;
