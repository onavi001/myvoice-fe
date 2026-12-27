import type { ComponentType, ReactNode, SVGProps } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  AcademicCapIcon,
  ArrowRightOnRectangleIcon,
  ChatBubbleLeftEllipsisIcon,
  ChevronRightIcon,
  PlusIcon,
  ShieldCheckIcon,
  SparklesIcon,
  TrophyIcon,
  UserCircleIcon,
  UserGroupIcon,
} from "@heroicons/react/24/outline";
import type { AppDispatch, RootState } from "../store";
import { logout } from "../store/userSlice";
import { navigateToProgressMedals } from "../utils/progressRoutes";

type ItemProps = {
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
  label: string;
  hint?: string;
  onClick: () => void;
  tone?: "default" | "accent" | "danger";
};

function Item({ Icon, label, hint, onClick, tone = "default" }: ItemProps) {
  const color = tone === "danger" ? "text-[#EF5350]" : tone === "accent" ? "text-[#5DD4F7]" : "text-[#E0E0E0]";
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className={`w-full flex items-center gap-3 px-4 min-h-14 text-left hover:bg-[#2D2D2D] touch-manipulation ${color}`}
      >
        <Icon className="w-6 h-6 shrink-0" aria-hidden />
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-medium">{label}</span>
          {hint && <span className="block text-xs text-[#888]">{hint}</span>}
        </span>
        {tone !== "danger" && <ChevronRightIcon className="w-4 h-4 shrink-0 text-[#666]" aria-hidden />}
      </button>
    </li>
  );
}

function Section({ title, id, children }: { title: string; id: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-5">
      <h2 id={id} className="px-1 mb-2 text-xs font-semibold uppercase tracking-wide text-[#888]">
        {title}
      </h2>
      <ul className="rounded-2xl border border-[#3C3C3C] bg-[#1F1F1F] divide-y divide-[#2D2D2D] overflow-hidden">
        {children}
      </ul>
    </section>
  );
}

/** «Más»: lo que no está en las pestañas, agrupado en entrenar, coach y cuenta. */
export default function More() {
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((state: RootState) => state.user.user);
  const role = user?.role;

  const handleLogout = () => {
    dispatch(logout());
    navigate("/login");
  };

  return (
    <div className="min-h-screen bg-[#1A1A1A] text-[#E0E0E0]">
      <div className="max-w-lg mx-auto p-4">
        <h1 className="sr-only">Más opciones</h1>

        <Section title="Entrenar" id="more-train">
          <Item
            Icon={PlusIcon}
            label="Nueva rutina"
            hint="Créala tú, paso a paso"
            onClick={() => navigate("/routine-form")}
          />
          <Item
            Icon={SparklesIcon}
            label="Crear rutina con IA"
            hint="Un plan a tu medida en segundos"
            tone="accent"
            onClick={() => navigate("/routine-AI")}
          />
          <Item Icon={TrophyIcon} label="Mis medallas" onClick={() => navigateToProgressMedals(navigate)} />
        </Section>

        {/* Un admin no tiene coach: /my-coach lo devuelve a inicio. */}
        {role !== "admin" && (
          <Section title="Coach" id="more-coach">
            {role === "coach" ? (
              <Item Icon={UserGroupIcon} label="Mis clientes" onClick={() => navigate("/coach")} />
            ) : (
              <Item
                Icon={UserGroupIcon}
                label={user?.coachId ? "Mi coach" : "Buscar coach"}
                onClick={() => navigate("/my-coach")}
              />
            )}
            {role === "user" && (
              <Item
                Icon={AcademicCapIcon}
                label="Ser coach"
                hint="Solicitud para entrenar a otros"
                onClick={() => navigate("/become-coach")}
              />
            )}
          </Section>
        )}

        <Section title="Cuenta" id="more-account">
          <Item Icon={UserCircleIcon} label="Editar perfil" onClick={() => navigate("/profile/edit")} />
          <Item
            Icon={ChatBubbleLeftEllipsisIcon}
            label="Tu opinión"
            hint="Ideas y ayuda con la app"
            onClick={() => navigate("/tu-opinion")}
          />
          {role === "admin" && <Item Icon={ShieldCheckIcon} label="Admin" onClick={() => navigate("/admin")} />}
          <Item Icon={ArrowRightOnRectangleIcon} label="Cerrar sesión" tone="danger" onClick={handleLogout} />
        </Section>
      </div>
    </div>
  );
}
