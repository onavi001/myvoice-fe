import { useSelector } from "react-redux";
import { Navigate, useNavigate } from "react-router-dom";
import { RootState } from "../store";
import Button from "../components/Button";
import Card from "../components/Card";
import { m } from "framer-motion";
import { UserIcon } from "@heroicons/react/20/solid";

export default function Home() {
  const { user, token } = useSelector((state: RootState) => state.user);
  const navigate = useNavigate();

  // Navegar durante el render no redirige (React Router lo ignora y avisa): se usa <Navigate>.
  if (!token) return <Navigate to="/login" replace />;

  // La cuarta tarjeta depende del rol. Un admin iba a /my-coach, que lo devuelve aquí: el botón no hacía nada.
  const roleCard =
    user?.role === "coach"
      ? { title: "Mis Clientes", text: "Gestiona tus clientes y sus rutinas.", action: "Ver clientes", path: "/coach" }
      : user?.role === "admin"
        ? {
            title: "Administración",
            text: "Gestiona usuarios, solicitudes de coach y opiniones.",
            action: "Ir al panel",
            path: "/admin",
          }
        : {
            title: "Mi Entrenador",
            text: "Encuentra o conecta con tu entrenador personal.",
            action: user?.coachId ? "Mi coach" : "Buscar coach",
            path: "/my-coach",
          };

  const titleVariants = {
    hidden: { opacity: 0, y: -20 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: "easeOut" as const } },
  };

  const cardVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: (i: number) => ({
      opacity: 1,
      y: 0,
      transition: { duration: 0.6, delay: i * 0.2, ease: "easeOut" as const },
    }),
  };

  return (
    <div className="min-h-screen bg-[#1A1A1A] text-[#E0E0E0] flex flex-col items-center p-6">
      {/* Header */}
      <m.h1
        className="text-4xl md:text-5xl font-bold text-[#34C759] mt-12 mb-4 text-center"
        variants={titleVariants}
        initial="hidden"
        animate="visible"
      >
        ¡Bienvenido, {user?.username || "Usuario"}!
      </m.h1>
      <m.p
        className="text-lg md:text-xl text-[#E0E0E0] mb-10 text-center max-w-3xl"
        variants={titleVariants}
        initial="hidden"
        animate="visible"
        transition={{ delay: 0.2 }}
      >
        Explora tus rutinas, sigue tu progreso y alcanza tus metas con My Voice.
      </m.p>

      {/* Opciones principales */}
      <div className="max-w-5xl w-full grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-4 gap-8">
        <m.div custom={0} variants={cardVariants} initial="hidden" animate="visible">
          <Card className="bg-[#252525] border-2 border-[#4A4A4A] p-8 rounded-md text-center hover:shadow-lg hover:bg-[#2D2D2D] hover:ring-2 hover:ring-[#34C759] transition-all duration-300">
            <h2 className="text-2xl font-semibold text-[#34C759] mb-3">Mis Rutinas</h2>
            <p className="text-[#CCCCCC] mb-6 text-sm">Gestiona y sigue tus planes de entrenamiento personalizados.</p>
            <Button
              onClick={() => navigate("/routine")}
              className="bg-[#34C759] text-black hover:bg-[#2DAF47] rounded-md py-2 px-6 text-sm font-semibold border border-[#2DAF47] shadow-md focus:ring-2 focus:ring-[#34C759] focus:ring-offset-2 focus:ring-offset-[#1A1A1A] transition-all duration-200"
            >
              Ir a Rutinas
            </Button>
          </Card>
        </m.div>

        <m.div custom={1} variants={cardVariants} initial="hidden" animate="visible">
          <Card className="bg-[#252525] border-2 border-[#4A4A4A] p-8 rounded-md text-center hover:shadow-lg hover:bg-[#2D2D2D] hover:ring-2 hover:ring-[#34C759] transition-all duration-300">
            <h2 className="text-2xl font-semibold text-[#34C759] mb-3">Progreso</h2>
            <p className="text-[#CCCCCC] mb-6 text-sm">Revisa tus avances, estadísticas y logros.</p>
            <Button
              onClick={() => navigate("/progress")}
              className="bg-[#34C759] text-black hover:bg-[#2DAF47] rounded-md py-2 px-6 text-sm font-semibold border border-[#2DAF47] shadow-md focus:ring-2 focus:ring-[#34C759] focus:ring-offset-2 focus:ring-offset-[#1A1A1A] transition-all duration-200"
            >
              Ver Progreso
            </Button>
          </Card>
        </m.div>

        <m.div custom={2} variants={cardVariants} initial="hidden" animate="visible">
          <Card className="bg-[#252525] border-2 border-[#4A4A4A] p-8 rounded-md text-center hover:shadow-lg hover:bg-[#2D2D2D] hover:ring-2 hover:ring-[#34C759] transition-all duration-300">
            <h2 className="text-2xl font-semibold text-[#34C759] mb-3">Crear Rutina</h2>
            <p className="text-[#CCCCCC] mb-6 text-sm">Diseña un nuevo plan adaptado a tus objetivos.</p>
            <Button
              onClick={() => navigate("/routine-form")}
              className="bg-[#34C759] text-black hover:bg-[#2DAF47] rounded-md py-2 px-6 text-sm font-semibold border border-[#2DAF47] shadow-md focus:ring-2 focus:ring-[#34C759] focus:ring-offset-2 focus:ring-offset-[#1A1A1A] transition-all duration-200"
            >
              Nueva Rutina
            </Button>
          </Card>
        </m.div>

        <m.div custom={3} variants={cardVariants} initial="hidden" animate="visible">
          <Card className="bg-[#252525] border-2 border-[#4A4A4A] p-8 rounded-md text-center hover:shadow-lg hover:bg-[#2D2D2D] hover:ring-2 hover:ring-[#34C759] transition-all duration-300">
            <h2 className="text-2xl font-semibold text-[#34C759] mb-3">{roleCard.title}</h2>
            <p className="text-[#CCCCCC] mb-6 text-sm">{roleCard.text}</p>
            <Button
              onClick={() => navigate(roleCard.path)}
              className="bg-[#34C759] text-black hover:bg-[#2DAF47] rounded-md py-2 px-6 text-sm font-semibold border border-[#2DAF47] shadow-md focus:ring-2 focus:ring-[#34C759] focus:ring-offset-2 focus:ring-offset-[#1A1A1A] transition-all duration-200 flex items-center justify-center gap-2"
            >
              <UserIcon className="w-5 h-5" aria-hidden /> {roleCard.action}
            </Button>
          </Card>
        </m.div>
      </div>

      <m.p
        className="mt-10 text-center text-sm text-[#888] max-w-md"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.8 }}
      >
        ¿Tienes una idea o necesitas ayuda con la app?{" "}
        <button
          type="button"
          onClick={() => navigate("/tu-opinion")}
          className="text-[#5DD4F7] font-medium hover:text-[#34C759] underline-offset-2 hover:underline touch-manipulation"
        >
          Cuéntanos en Tu opinión
        </button>
        — sin compromiso.
      </m.p>
    </div>
  );
}
