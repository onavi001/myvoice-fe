import { useState, useEffect, useCallback, memo } from "react";
import { Provider, useDispatch, useSelector } from "react-redux";
import { BrowserRouter as Router, Routes, Route, useNavigate, useLocation, Navigate, Outlet } from "react-router-dom";
import { store, RootState, AppDispatch } from "./store";
import { verifyUser, logout } from "./store/userSlice";
import { motion, AnimatePresence } from "framer-motion";
import Navbar from "./components/Navbar";
import Loader from "./components/Loader";
import Layout from "./components/layout";
import Home from "./pages/Home";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import Routine from "./pages/Routine";
import RoutineAI from "./pages/RoutineAI";
import RoutineForm from "./pages/RoutineForm";
import Progress from "./pages/Progress";
import RoutineEdit from "./pages/RoutineEdit";
import { Helmet, HelmetProvider } from "react-helmet-async";
import ExerciseVideos from "./pages/ExerciseVideos";
import OfflineNotice from "./components/OfflineNotice";
import CoachesDashboard from "./pages/CoachesDashboard";
import CoachDashboard from "./pages/CoachDashboard";
import ClientProfile from "./pages/ClientProfile";
import MyCoach from "./pages/MyCoach";
import JoinCoach from "./pages/JoinCoach";
import BecomeCoach from "./pages/BecomeCoach";
import EditProfile from "./pages/EditProfile";
import YourVoice from "./pages/YourVoice";
import Admin from "./pages/Admin";
import { RoutineAiOnboardingProvider } from "./contexts/RoutineAiOnboardingProvider";
import { FeaturedMedalProvider } from "./contexts/FeaturedMedalProvider";
import AppUpdateGate from "./components/AppUpdateGate";
import { useAppDataBootstrap } from "./hooks/useAppDataBootstrap";

interface ProtectedRouteProps {
  children: React.ReactNode;
}

interface AppInitializerProps {
  children: React.ReactNode;
}

interface RouteConfig {
  path: string;
  element: React.ReactNode;
  protected: boolean;
}
const PUBLIC_PATHS = [
  "/",
  "/login",
  "/forgot-password",
  "/reset-password",
  "/auth/forgot-password",
  "/auth/reset-password",
  "/join-coach",
];

const ProtectedAdminRoute: React.FC = () => {
  const { user, token } = useSelector((state: RootState) => state.user);

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role !== "admin") {
    return <Navigate to="/routine" replace />;
  }

  return <Outlet />;
};

const ProtectedRoute = memo(function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { token, loading } = useSelector((state: RootState) => state.user);
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#1A1A1A] text-[#E0E0E0] flex flex-col items-center justify-center">
        <Loader />
      </div>
    );
  }

  if (!token) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <>{children}</>;
});

const AppInitializer = memo(function AppInitializer({ children }: AppInitializerProps) {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const location = useLocation();
  const { loading, token, user } = useSelector((state: RootState) => state.user);
  const selectedRoutine = useSelector((state: RootState) => state.routine.selectedRoutineId);
  const [isInitialLoad, setIsInitialLoad] = useState<boolean>(true);
  const [isRouteChanging, setIsRouteChanging] = useState<boolean>(false);

  useAppDataBootstrap();

  useEffect(() => {
    dispatch(verifyUser()).finally(() => setIsInitialLoad(false));
  }, [dispatch]);

  useEffect(() => {
    if (isInitialLoad) return;
    const isPublicPath = PUBLIC_PATHS.includes(location.pathname) || location.pathname.startsWith("/join-coach/");
    if (!token && !isPublicPath) {
      navigate("/login", { replace: true });
    } else if (token && location.pathname === "/login") {
      navigate("/routine", { replace: true });
    } else if (token && location.pathname === "/") {
      navigate("/home", { replace: true });
    }
  }, [token, location.pathname, isInitialLoad, navigate]);

  useEffect(() => {
    setIsRouteChanging(true);
    const timer = setTimeout(() => setIsRouteChanging(false), 300);
    return () => clearTimeout(timer);
  }, [location]);

  const showNavbar = token && location.pathname !== "/login";
  const isLoading = isInitialLoad || loading || isRouteChanging;

  const onMyRoutine = useCallback(() => navigate("/routine"), [navigate]);
  const onNewRoutine = useCallback(() => navigate("/routine-form"), [navigate]);
  const onProgress = useCallback(() => navigate("/progress"), [navigate]);
  const onAdmin = useCallback(() => navigate("/admin"), [navigate]);
  const onLogout = useCallback(() => {
    dispatch(logout());
    navigate("/login");
  }, [dispatch, navigate]);
  const onGenerateRoutine = useCallback(() => navigate("/routine-AI"), [navigate]);
  const onEditRoutine = useCallback(
    () =>
      location.pathname === "/routine" && selectedRoutine !== null
        ? navigate(`/routine-edit/${selectedRoutine}`)
        : undefined,
    [navigate, location.pathname, selectedRoutine]
  );

  if (isLoading) {
    return (
      <AnimatePresence>
        {isLoading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="min-h-screen bg-[#1A1A1A] text-[#E0E0E0] flex flex-col items-center justify-center"
          >
            <Loader />
          </motion.div>
        )}
      </AnimatePresence>
    );
  }

  return (
    <RoutineAiOnboardingProvider>
      <FeaturedMedalProvider>
        <AppUpdateGate />
        {showNavbar && (
          <Navbar
            onMyRoutine={onMyRoutine}
            onNewRoutine={onNewRoutine}
            onProgress={onProgress}
            onAdmin={onAdmin}
            onLogout={onLogout}
            onGenerateRoutine={onGenerateRoutine}
            onEditRoutine={onEditRoutine}
          />
        )}
        {user ? <Layout>{children}</Layout> : children}
      </FeaturedMedalProvider>
    </RoutineAiOnboardingProvider>
  );
});

const routes: RouteConfig[] = [
  { path: "/login", element: <Login />, protected: false },
  { path: "/forgot-password", element: <ForgotPassword />, protected: false },
  { path: "/reset-password", element: <ResetPassword />, protected: false },
  { path: "/auth/forgot-password", element: <ForgotPassword />, protected: false },
  { path: "/auth/reset-password", element: <ResetPassword />, protected: false },
  { path: "/", element: <Landing />, protected: false },
  { path: "/home", element: <Home />, protected: true },
  { path: "/routine", element: <Routine />, protected: true },
  { path: "/routine-AI", element: <RoutineAI />, protected: true },
  { path: "/routine-form", element: <RoutineForm />, protected: true },
  { path: "/progress", element: <Progress />, protected: true },
  { path: "/routine-edit/:routineId", element: <RoutineEdit />, protected: true },
  {
    path: "/routine-edit/:routineId/videos/:dayIndex/:exerciseIndex",
    element: <ExerciseVideos />,
    protected: true,
  },
  { path: "/my-coach", element: <MyCoach />, protected: true },
  { path: "/join-coach", element: <JoinCoach />, protected: false },
  { path: "/join-coach/:code", element: <JoinCoach />, protected: false },
  { path: "/become-coach", element: <BecomeCoach />, protected: true },
  { path: "/coaches/*", element: <CoachesDashboard />, protected: true },
  { path: "/coach/*", element: <CoachDashboard />, protected: true },
  { path: "/coach/client/:clientId", element: <ClientProfile />, protected: true },
  { path: "/profile/edit", element: <EditProfile />, protected: true },
  { path: "/tu-opinion", element: <YourVoice />, protected: true },
];

function RouteSeo() {
  const location = useLocation();

  const seoByPath: Record<string, { title: string; description: string }> = {
    "/": {
      title: "My Voice Fit | Rutinas y progreso",
      description: "Organiza tu gym con rutinas, progreso e IA. App gratis en Android y acceso web.",
    },
    "/login": {
      title: "Iniciar Sesion | My Voice",
      description: "Accede a My Voice para gestionar tus rutinas.",
    },
    "/routine": {
      title: "Mis Rutinas | My Voice",
      description: "Consulta y administra tus rutinas de entrenamiento.",
    },
    "/routine-AI": {
      title: "Rutina con IA | My Voice",
      description: "Genera rutinas personalizadas con IA en My Voice.",
    },
    "/routine-form": {
      title: "Nueva Rutina | My Voice",
      description: "Crea una rutina nueva en My Voice.",
    },
    "/progress": {
      title: "Progreso | My Voice",
      description: "Monitorea tu avance y rendimiento de entrenamiento.",
    },
    "/tu-opinion": {
      title: "Tu opinión | My Voice",
      description: "Comparte ideas, problemas o sugerencias para mejorar My Voice.",
    },
    "/my-coach": {
      title: "Mi coach | My Voice",
      description: "Tu entrenador asignado y rutinas personalizadas.",
    },
    "/become-coach": {
      title: "Ser coach | My Voice",
      description: "Solicita convertirte en coach y gestiona clientes en My Voice.",
    },
    "/admin": {
      title: "Admin | My Voice",
      description: "Panel de administracion de My Voice.",
    },
  };

  const matchedSeo =
    seoByPath[location.pathname] ||
    (location.pathname.startsWith("/routine-edit/")
      ? {
          title: "Editar Rutina | My Voice",
          description: "Edita una rutina existente en My Voice.",
        }
      : location.pathname.startsWith("/coach")
        ? {
            title: "Coach | My Voice",
            description: "Gestion de clientes y rutinas para coaches.",
          }
        : {
            title: "My Voice",
            description: "Plataforma de entrenamiento y seguimiento.",
          });

  return (
    <Helmet>
      <title>{matchedSeo.title}</title>
      <meta name="description" content={matchedSeo.description} />
    </Helmet>
  );
}

function App() {
  return (
    <HelmetProvider>
      <Provider store={store}>
        <Helmet>
          <link rel="icon" href="/favicon.ico" />
          <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
          <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
          <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />
          <link rel="manifest" href="/site.webmanifest" />
          <meta name="apple-mobile-web-app-capable" content="yes" />
          <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
          <title>My Voice</title>
        </Helmet>
        <OfflineNotice />
        <Router>
          <RouteSeo />
          <AppInitializer>
            <Routes>
              {routes.map(({ path, element, protected: isProtected }, index) => (
                <Route
                  key={index}
                  path={path}
                  element={isProtected ? <ProtectedRoute>{element}</ProtectedRoute> : element}
                />
              ))}
              <Route element={<ProtectedAdminRoute />}>
                <Route path="/admin" element={<Admin />} />
              </Route>
            </Routes>
          </AppInitializer>
        </Router>
      </Provider>
    </HelmetProvider>
  );
}

export default App;
