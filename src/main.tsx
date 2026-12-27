import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { LazyMotion } from "framer-motion";
import "./index.css";
import App from "./App.tsx";
import AppErrorBoundary from "./components/AppErrorBoundary.tsx";
import { loadAdSenseOnWeb } from "./utils/adsense";
import { installGlobalErrorReporting } from "./utils/errorReporter";

installGlobalErrorReporting();
loadAdSenseOnWeb();

const loadMotionFeatures = () => import("./utils/motionFeatures").then((mod) => mod.default);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppErrorBoundary>
      {/* strict: falla si alguien vuelve a usar `motion.*`, que metería el motor completo en el bundle. */}
      <LazyMotion features={loadMotionFeatures} strict>
        <App />
      </LazyMotion>
    </AppErrorBoundary>
  </StrictMode>
);
