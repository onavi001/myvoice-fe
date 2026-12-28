import { Link } from "react-router-dom";
import { CheckCircleIcon } from "@heroicons/react/24/outline";

const POINTS = ["Rutina hecha para ti con IA", "Marca tus series y ve tu progreso", "Gratis y sin anuncios"] as const;

/** Primera apertura de la app: crear la rutina sin registrarse, o entrar si ya hay cuenta. */
export default function Welcome() {
  return (
    <div className="min-h-screen bg-[#0A0A0A] text-[#E0E0E0] flex flex-col px-6 pt-[max(2rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <main className="flex flex-1 flex-col items-center justify-center text-center">
        <img
          src="/assets/happy/happy-coach-idle.png?v=8"
          alt="Happy, mascota de My Voice Fit"
          width={200}
          height={200}
          className="h-44 w-44 object-contain drop-shadow-2xl"
        />
        <p className="mt-4 text-sm font-semibold text-[#34C759]">My Voice Fit</p>
        <h1 className="mt-2 text-3xl font-bold leading-tight text-white">Tu rutina de gym lista en 1 minuto</h1>
        <p className="mt-3 max-w-xs text-base text-[#B0B0B0]">
          Responde unas preguntas rápidas y te armamos un plan. Crea tu cuenta solo si te gusta.
        </p>
        <ul className="mt-6 space-y-2 text-left text-sm">
          {POINTS.map((point) => (
            <li key={point} className="flex items-center gap-2">
              <CheckCircleIcon className="h-5 w-5 shrink-0 text-[#34C759]" aria-hidden />
              {point}
            </li>
          ))}
        </ul>
      </main>

      <div className="mx-auto flex w-full max-w-sm flex-col gap-3">
        <Link
          to="/empezar"
          className="inline-flex min-h-14 items-center justify-center rounded-xl bg-[#34C759] px-6 text-base font-semibold text-black shadow-[0_0_24px_rgba(52,199,89,0.25)] active:bg-[#2DAF47] touch-manipulation"
        >
          Crear mi rutina gratis
        </Link>
        <Link
          to="/login"
          className="inline-flex min-h-12 items-center justify-center rounded-xl border border-[#4A4A4A] px-6 text-sm font-semibold text-[#E0E0E0] active:border-[#34C759] touch-manipulation"
        >
          Ya tengo cuenta
        </Link>
      </div>
    </div>
  );
}
