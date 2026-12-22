import { useSelector } from "react-redux";
import { Navigate } from "react-router-dom";
import type { RootState } from "../store";
import { isWebPlatform } from "../utils/platform";
import Landing from "./Landing";

// La presentación pública (con "Descargar gratis") solo tiene sentido en la web.
// En la app instalada, "/" lleva directo a entrar o al inicio si ya hay sesión.
export default function StartPage() {
  const token = useSelector((state: RootState) => state.user.token);
  if (isWebPlatform()) return <Landing />;
  return <Navigate to={token ? "/home" : "/login"} replace />;
}
