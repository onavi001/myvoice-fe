import { useSelector } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import { RootState } from "../store";
import NavbarFeaturedMedal from "./navbar/NavbarFeaturedMedal";
import AppTabBar from "./navigation/AppTabBar";
import { screenTitle, showTabBar } from "./navigation/tabRoutes";
import { WIDE_SCREEN_QUERY, useMediaQuery } from "../hooks/useMediaQuery";

/** Encabezado: logo (lleva a la rutina), nombre de la pantalla y medalla destacada; en pantallas anchas, también las pestañas. */
export default function Navbar() {
  const { user } = useSelector((state: RootState) => state.user);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const wide = useMediaQuery(WIDE_SCREEN_QUERY);

  return (
    <header className="relative bg-[#1A1A1A] px-2 py-1.5 sm:p-2 shadow-md border-b border-[#4A4A4A] z-50">
      <div className="max-w-4xl mx-auto flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={() => navigate("/routine")}
          className="flex text-[#E0E0E0] items-center text-lg font-semibold shrink-0 touch-manipulation"
          aria-label="Ir a mi rutina"
        >
          <img
            src="/android-chrome-192x192.png"
            alt=""
            width={40}
            height={40}
            className="w-9 h-9 sm:w-10 sm:h-10 shrink-0"
          />
          <span className="hidden sm:inline ml-2">MyVoice</span>
        </button>
        <p className="sm:hidden min-w-0 truncate text-base font-semibold text-[#E0E0E0]">{screenTitle(pathname)}</p>
        {user && wide && showTabBar(pathname) && (
          <div className="mx-auto">
            <AppTabBar placement="top" />
          </div>
        )}
        {user && (
          <div className="ml-auto flex items-center shrink-0">
            <NavbarFeaturedMedal />
          </div>
        )}
      </div>
    </header>
  );
}
