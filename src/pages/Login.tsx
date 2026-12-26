import { useState, useEffect } from "react";
import { useSelector, useDispatch } from "react-redux";
import { AppDispatch, RootState } from "../store";
import { loginUser, loginWithGoogle, registerUser } from "../store/userSlice";

import Button from "../components/Button";
import Input from "../components/Input";
import { m } from "framer-motion";
import gymAI from "/gymAI.png";

import { Link, useLocation, useNavigate } from "react-router-dom";
import InstallPrompt from "../components/InstallPrompt";
import GoogleSignInButton from "../components/GoogleSignInButton";
import { googleSignInAvailable } from "../utils/googleIdentity";
import { PASSWORD_HINT, passwordRuleError } from "../utils/passwordRule";
import { TEXT_LIMITS } from "../utils/textLimits";

/**
 * Ruta interna a la que volver tras entrar. La ruta protegida guarda la `location` completa
 * y otras pantallas (invitación de coach) un texto; cualquier otra cosa lleva a /home.
 */
function resolveRedirect(state: unknown): string {
  const from = typeof state === "object" && state && "from" in state ? state.from : undefined;
  let path: string | undefined;
  if (typeof from === "string") {
    path = from;
  } else if (typeof from === "object" && from && "pathname" in from && typeof from.pathname === "string") {
    const search = "search" in from && typeof from.search === "string" ? from.search : "";
    const hash = "hash" in from && typeof from.hash === "string" ? from.hash : "";
    path = `${from.pathname}${search}${hash}`;
  }
  const isInternal = path?.startsWith("/") && !path.startsWith("//") && !path.startsWith("/\\");
  if (!path || !isInternal || path.startsWith("/login")) return "/home";
  return path;
}

export default function Login() {
  const dispatch: AppDispatch = useDispatch();
  const { user, loading } = useSelector((state: RootState) => state.user);
  const navigate = useNavigate();
  const location = useLocation();
  const redirectAfterAuth = resolveRedirect(location.state);

  // "Crear cuenta" desde otras pantallas (p. ej. al acabarse las pruebas sin cuenta) abre directo el registro.
  const [isRegister, setIsRegister] = useState(
    () => typeof location.state === "object" && location.state !== null && "register" in location.state
  );
  const [formData, setFormData] = useState({ username: "", email: "", password: "" });
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (user && !loading) {
      navigate(redirectAfterAuth);
    }
  }, [user, loading, navigate, redirectAfterAuth]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    // La regla solo se aplica al crear la cuenta: para entrar vale cualquier contraseña guardada.
    const ruleError = isRegister ? passwordRuleError(formData.password) : null;
    if (ruleError) {
      setFormError(ruleError);
      return;
    }
    let accountCreated = false;
    try {
      if (isRegister) {
        await dispatch(registerUser(formData)).unwrap();
        accountCreated = true;
      }
      // Tras registrarse se inicia sesión con los mismos datos: el alta no devuelve token.
      await dispatch(loginUser({ email: formData.email, password: formData.password })).unwrap();
      navigate(redirectAfterAuth);
    } catch (err) {
      // Los thunks rechazan con el mensaje del servidor (p. ej. "Correo o contraseña incorrectos").
      const message = typeof err === "string" && err ? err : "Error al procesar. Verifica tus datos.";
      if (accountCreated) {
        setIsRegister(false);
        setFormError(`Tu cuenta se creó, pero no pudimos iniciar sesión: ${message}`);
      } else {
        setFormError(message);
      }
    }
  };

  const handleGoogle = async (idToken: string) => {
    setFormError(null);
    try {
      await dispatch(loginWithGoogle({ idToken })).unwrap();
      navigate(redirectAfterAuth);
    } catch (err) {
      setFormError(typeof err === "string" && err ? err : "No se pudo entrar con Google");
    }
  };

  const textVariants = {
    hidden: { opacity: 0, y: -20 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: "easeOut" as const } },
  };

  const formVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.6, delay: 0.2, ease: "easeOut" as const } },
  };

  const imageVariants = {
    hidden: { opacity: 0, scale: 0.9 },
    visible: { opacity: 1, scale: 1, transition: { duration: 0.8, delay: 0.4, ease: "easeOut" as const } },
  };

  return (
    <>
      <InstallPrompt />
      <div>
        <title>My Voice - Tu Compañero de Fitness</title>
        <meta name="description" content="Lleva tus rutinas al siguiente nivel con My Voice" />
      </div>
      <div className="min-h-screen bg-[#1A1A1A] text-white flex flex-col items-center justify-center p-4">
        {/* Hero Section */}
        <div className="max-w-4xl w-full flex flex-col md:flex-row items-center justify-between gap-8">
          {/* Texto y formulario */}
          <div className="flex-1 text-center md:text-left">
            <m.h1
              className="text-4xl md:text-5xl font-bold text-[#34C759] mb-4"
              variants={textVariants}
              initial="hidden"
              animate="visible"
            >
              My Voice
            </m.h1>
            <m.p
              className="text-lg md:text-xl text-[#D1D1D1] mb-6"
              variants={textVariants}
              initial="hidden"
              animate="visible"
              transition={{ delay: 0.1 }}
            >
              Tu compañero perfecto para crear, seguir y optimizar tus rutinas de entrenamiento.
            </m.p>

            {/* Formulario */}
            <m.form
              onSubmit={handleSubmit}
              className="space-y-4 max-w-md mx-auto md:mx-0"
              variants={formVariants}
              initial="hidden"
              animate="visible"
              key={isRegister ? "register" : "login"}
            >
              {isRegister && (
                <Input
                  name="username"
                  maxLength={TEXT_LIMITS.username}
                  type="text"
                  placeholder="Nombre de usuario"
                  autoComplete="nickname"
                  value={formData.username}
                  onChange={handleChange}
                  className="w-full bg-[#2D2D2D] border border-[#4A4A4A] text-white placeholder-[#B0B0B0] rounded-md p-3 text-sm focus:ring-2 focus:ring-[#34C759] focus:border-transparent"
                  required
                />
              )}
              <Input
                name="email"
                type="email"
                placeholder="Correo electrónico"
                autoComplete="email"
                value={formData.email}
                onChange={handleChange}
                className="w-full bg-[#2D2D2D] border border-[#4A4A4A] text-white placeholder-[#B0B0B0] rounded-md p-3 text-sm focus:ring-2 focus:ring-[#34C759] focus:border-transparent"
                required
              />
              <Input
                name="password"
                type="password"
                placeholder="Contraseña"
                autoComplete={isRegister ? "new-password" : "current-password"}
                value={formData.password}
                onChange={handleChange}
                className="w-full bg-[#2D2D2D] border border-[#4A4A4A] text-white placeholder-[#B0B0B0] rounded-md p-3 text-sm focus:ring-2 focus:ring-[#34C759] focus:border-transparent"
                required
              />
              {isRegister && <p className="text-xs text-[#B0B0B0]">{PASSWORD_HINT}</p>}
              {formError && (
                <m.p
                  role="alert"
                  className="text-[#EF5350] text-sm"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.3 }}
                >
                  {formError}
                </m.p>
              )}
              <Button
                type="submit"
                disabled={loading}
                className="w-full bg-[#34C759] text-black hover:bg-[#2DAF47] rounded-md py-3 px-4 text-sm font-semibold border border-[#2DAF47] shadow-md transition-all disabled:opacity-50"
              >
                {loading ? "Cargando..." : isRegister ? "Registrarse" : "Iniciar Sesión"}
              </Button>
            </m.form>

            {googleSignInAvailable() && (
              <div className="mt-4 max-w-md mx-auto md:mx-0 space-y-3">
                <p className="text-center text-xs text-[#888]">o</p>
                <GoogleSignInButton onCredential={(idToken) => void handleGoogle(idToken)} />
              </div>
            )}

            {/* Alternar entre login y register + forgot-password */}
            <m.div
              className="mt-4 text-[#B0B0B0] text-sm space-y-2"
              variants={formVariants}
              initial="hidden"
              animate="visible"
              transition={{ delay: 0.3 }}
            >
              <button
                onClick={() => setIsRegister(!isRegister)}
                className="block w-full text-center hover:text-[#34C759] transition-colors"
              >
                {isRegister ? "¿Ya tienes cuenta? Inicia sesión" : "¿No tienes cuenta? Regístrate"}
              </button>
              <Link to="/forgot-password" className="block w-full text-center hover:text-[#34C759] transition-colors">
                ¿Olvidaste tu contraseña?
              </Link>
            </m.div>
          </div>

          {/* Imagen decorativa */}
          <m.div className="flex-1 hidden md:block" variants={imageVariants} initial="hidden" animate="visible">
            <img
              src={gymAI}
              alt="Persona entrenando"
              width={400}
              height={400}
              className="object-cover rounded-lg shadow-lg"
            />
          </m.div>
        </div>

        {/* Footer */}
        <m.footer
          className="mt-12 text-[#B0B0B0] text-sm text-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.6 }}
        >
          <p>© {new Date().getFullYear()} My Voice Fit. Todos los derechos reservados.</p>
          <p className="mt-2">
            <a href="/privacy-policy.html" className="text-[#34C759] hover:underline">
              Política de privacidad
            </a>
          </p>
        </m.footer>
      </div>
    </>
  );
}
