import { useCallback, useEffect, useState } from "react";
import Loader from "../Loader";
import RetryButton from "../RetryButton";
import Select from "../Select";
import {
  fetchGrowthFunnel,
  type ChallengeFunnel,
  type GrowthFunnel,
  type StarterFunnel,
} from "../../services/growthApi";
import type { ApiError } from "../../utils/apiClient";

const PERIODS = [4, 8, 12, 26] as const;

const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

function formatWeek(isoDate: string) {
  const date = new Date(`${isoDate}T00:00:00Z`);
  return date.toLocaleDateString("es-ES", { day: "numeric", month: "short", timeZone: "UTC" });
}

type Step = { label: string; value: string; pct: number; hint?: string };

function funnelSteps({ totals }: GrowthFunnel): Step[] {
  const { registered, createdRoutine, trained, week2Eligible, returnedWeek2 } = totals;
  return [
    { label: "Se registraron", value: String(registered), pct: registered > 0 ? 100 : 0 },
    { label: "Crearon una rutina", value: String(createdRoutine), pct: percent(createdRoutine, registered) },
    {
      label: "Entrenaron",
      value: String(trained),
      pct: percent(trained, registered),
      hint: "Marcaron al menos un ejercicio",
    },
    {
      label: "Volvieron la 2.ª semana",
      value: `${returnedWeek2} de ${week2Eligible}`,
      pct: percent(returnedWeek2, week2Eligible),
      hint: "Entre el día 7 y el 14; solo quien lleva 2 semanas o más",
    },
  ];
}

function starterSteps(starter: StarterFunnel): Step[] {
  const { plans, firstWorkout, threeWorkouts, week2Eligible, returnedWeek2, leveledUp, graduated } = starter;
  const steps: Step[] = [
    { label: "Crearon un plan de inicio", value: String(plans), pct: plans > 0 ? 100 : 0 },
    { label: "Hicieron su primer entreno", value: String(firstWorkout), pct: percent(firstWorkout, plans) },
    {
      label: "Llegaron a 3 entrenos",
      value: String(threeWorkouts),
      pct: percent(threeWorkouts, plans),
      hint: "Un entreno es un día del plan con algún ejercicio hecho",
    },
    {
      label: "Volvieron la 2.ª semana",
      value: `${returnedWeek2} de ${week2Eligible}`,
      pct: percent(returnedWeek2, week2Eligible),
      hint: "Entre el día 7 y el 14; solo planes con 2 semanas o más",
    },
    { label: "Subieron de nivel", value: String(leveledUp), pct: percent(leveledUp, plans) },
  ];
  if (graduated !== undefined) {
    steps.push({
      label: "Se graduaron",
      value: String(graduated),
      pct: percent(graduated, plans),
      hint: "Eligieron un plan intermedio o personalizarlo con IA",
    });
  }
  return steps;
}

function challengeSteps(challenge: ChallengeFunnel): Step[] {
  const { joined, trained, halfway, completed, ended } = challenge;
  return [
    { label: "Se apuntaron", value: String(joined), pct: joined > 0 ? 100 : 0 },
    { label: "Entrenaron algún día", value: String(trained), pct: percent(trained, joined) },
    { label: "Llegaron a la mitad", value: String(halfway), pct: percent(halfway, joined), hint: "6 días entrenados" },
    {
      label: "Completaron el reto",
      value: `${completed} de ${ended}`,
      pct: percent(completed, ended),
      hint: "12 días en 30; solo quien ya terminó sus 30 días",
    },
  ];
}

function FunnelSteps({ label, steps }: { label: string; steps: Step[] }) {
  return (
    <ul aria-label={label} className="space-y-3">
      {steps.map((step) => (
        <li key={step.label}>
          <div className="flex items-baseline justify-between gap-2 text-sm">
            <span className="text-[#E0E0E0]">
              {step.label}
              {step.hint && <span className="block text-xs text-[#8A8A8A]">{step.hint}</span>}
            </span>
            <span className="whitespace-nowrap text-[#E0E0E0]">
              <strong className="font-semibold">{step.value}</strong>{" "}
              <span className="text-[#34C759]">· {step.pct} %</span>
            </span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-[#1A1A1A]" aria-hidden>
            <div className="h-2 rounded-full bg-[#34C759]" style={{ width: `${step.pct}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

type Props = { onUnauthorized: () => void };

/** Embudo de usuarios nuevos: en qué paso se pierde la gente. Solo conteos. */
export default function AdminGrowthSection({ onUnauthorized }: Props) {
  const [weeks, setWeeks] = useState<number>(8);
  const [data, setData] = useState<GrowthFunnel | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (period: number) => {
      setLoading(true);
      setError(null);
      try {
        setData(await fetchGrowthFunnel(period));
      } catch (err) {
        const apiErr = err as ApiError;
        if (apiErr.status === 401 || apiErr.status === 403) {
          onUnauthorized();
          return;
        }
        setError(apiErr.message || "No se pudo cargar el embudo");
      } finally {
        setLoading(false);
      }
    },
    [onUnauthorized]
  );

  useEffect(() => {
    void load(weeks);
  }, [load, weeks]);

  return (
    <section aria-labelledby="admin-growth-title" className="mb-8 rounded-xl border border-[#3A3A3A] bg-[#252525] p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="admin-growth-title" className="text-lg font-semibold text-white">
            Usuarios nuevos
          </h2>
          <p className="text-xs text-[#B0B0B0]">En qué paso se quedan las personas que se registran.</p>
        </div>
        <Select
          aria-label="Periodo del embudo"
          value={weeks}
          onChange={(e) => setWeeks(Number(e.target.value))}
          className="p-2 text-sm"
        >
          {PERIODS.map((p) => (
            <option key={p} value={p}>
              Últimas {p} semanas
            </option>
          ))}
        </Select>
      </div>

      {error && (
        <div role="alert" className="mb-3 flex flex-wrap items-center gap-3 text-sm text-red-400">
          <span>{error}</span>
          <RetryButton onClick={() => void load(weeks)} retrying={loading} />
        </div>
      )}

      {loading && !data && <Loader />}

      {data && data.totals.registered === 0 && (
        <p className="text-sm text-[#B0B0B0]">Nadie se registró en este periodo.</p>
      )}

      {data && data.totals.registered > 0 && (
        <>
          <FunnelSteps label="Embudo de usuarios nuevos" steps={funnelSteps(data)} />

          <p className="mt-4 text-sm text-[#B0B0B0]">
            {data.activeLast7Days} {data.activeLast7Days === 1 ? "persona entrenó" : "personas entrenaron"} en los
            últimos 7 días.
          </p>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs text-[#E0E0E0]">
              <caption className="sr-only">Usuarios nuevos por semana de registro</caption>
              <thead className="text-[#B0B0B0]">
                <tr>
                  <th scope="col" className="py-1 pr-2 font-normal">
                    Semana
                  </th>
                  <th scope="col" className="py-1 pr-2 font-normal">
                    Registros
                  </th>
                  <th scope="col" className="py-1 pr-2 font-normal">
                    Rutina
                  </th>
                  <th scope="col" className="py-1 pr-2 font-normal">
                    Entrenaron
                  </th>
                  <th scope="col" className="py-1 font-normal">
                    Volvieron
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.cohorts
                  .filter((c) => c.registered > 0)
                  .map((c) => (
                    <tr key={c.weekStart} className="border-t border-[#3A3A3A]">
                      <th scope="row" className="py-1 pr-2 font-normal">
                        {formatWeek(c.weekStart)}
                      </th>
                      <td className="py-1 pr-2">{c.registered}</td>
                      <td className="py-1 pr-2">{c.createdRoutine}</td>
                      <td className="py-1 pr-2">{c.trained}</td>
                      <td className="py-1">{c.week2Eligible > 0 ? `${c.returnedWeek2} de ${c.week2Eligible}` : "—"}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {data?.starter && (
        <div className="mt-6 border-t border-[#3A3A3A] pt-4">
          <h3 className="text-base font-semibold text-white">Plan de inicio</h3>
          <p className="mb-3 text-xs text-[#B0B0B0]">
            Principiantes con plan sin IA creado en el periodo: cuántos siguen entrenando.
          </p>
          {data.starter.plans === 0 ? (
            <p className="text-sm text-[#B0B0B0]">Nadie creó un plan de inicio en este periodo.</p>
          ) : (
            <FunnelSteps label="Embudo del plan de inicio" steps={starterSteps(data.starter)} />
          )}
        </div>
      )}

      {data?.challenge && (
        <div className="mt-6 border-t border-[#3A3A3A] pt-4">
          <h3 className="text-base font-semibold text-white">Reto de 30 días</h3>
          <p className="mb-3 text-xs text-[#B0B0B0]">
            Personas que se apuntaron (o lo reiniciaron) en el periodo: 12 días entrenados en 30.
          </p>
          {data.challenge.joined === 0 ? (
            <p className="text-sm text-[#B0B0B0]">Nadie se apuntó al reto en este periodo.</p>
          ) : (
            <FunnelSteps label="Embudo del reto de 30 días" steps={challengeSteps(data.challenge)} />
          )}
        </div>
      )}
    </section>
  );
}
