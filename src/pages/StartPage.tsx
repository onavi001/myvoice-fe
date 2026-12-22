import { useSelector } from "react-redux";
import { Navigate } from "react-router-dom";
import type { RootState } from "../store";
import { hasDeviceAccount } from "../utils/deviceAccount";
import { isWebPlatform } from "../utils/platform";
import Landing from "./Landing";

// La presentación pública (con "Descargar gratis") solo tiene sentido en la web. En la app instalada,
// "/" lleva al inicio si hay sesión; si no, a la bienvenida la primera vez o al login si ya hubo una cuenta.
export default function StartPage() {
  const token = useSelector((state: RootState) => state.user.token);
  if (isWebPlatform()) return <Landing />;
  if (token) return <Navigate to="/home" replace />;
  return <Navigate to={hasDeviceAccount() ? "/login" : "/bienvenida"} replace />;
}
