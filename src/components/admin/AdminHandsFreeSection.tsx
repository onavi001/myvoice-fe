import { useCallback, useEffect, useState } from "react";
import { ArrowPathIcon } from "@heroicons/react/24/outline";
import Button from "../Button";
import RetryButton from "../RetryButton";
import {
  fetchHandsFreeUsage,
  type HandsFreeUsageDay,
  type HandsFreeUsageReport,
} from "../../services/handsFreeStatsApi";
import type { HandsFreeCommand } from "../../utils/handsFreeCommands";
import type { ApiError } from "../../utils/apiClient";

const DAYS = 30;

const COMMAND_LABELS: Array<[HandsFreeCommand, string]> = [
  ["done", "listo"],
  ["next", "siguiente"],
  ["previous", "anterior"],
  ["repeat", "repite"],
  ["moreTime", "más tiempo"],
];

/** La fecha viene en UTC (YYYY-MM-DD): se muestra tal cual, sin pasarla a la zona del teléfono. */
function formatDay(date: string) {
  const parsed = new Date(`${date}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString("es-ES", { day: "numeric", month: "short", timeZone: "UTC" });
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const commandsOf = (day: HandsFreeUsageDay) => COMMAND_LABELS.reduce((sum, [name]) => sum + day.commands[name], 0);

function totalsOf(days: HandsFreeUsageDay[]) {
  const sum = (pick: (day: HandsFreeUsageDay) => number) => days.reduce((total, day) => total + pick(day), 0);
  return {
    tipShown: sum((d) => d.tipShown),
    sessions: sum((d) => d.sessions),
    fromTip: sum((d) => d.fromTip),
    commands: sum(commandsOf),
    unrecognized: sum((d) => d.unrecognized),
    permissionDenied: sum((d) => d.permissionDenied),
    unavailable: sum((d) => d.unavailable),
    byCommand: COMMAND_LABELS.map(([name, label]) => ({ label, count: sum((d) => d.commands[name]) })),
  };
}

type Props = {
  onUnauthorized: () => void;
};

/** Uso del modo manos libres: quién lo usa, si vuelve y si los comandos se entienden. Solo conteos. */
export default function AdminHandsFreeSection({ onUnauthorized }: Props) {
  const [report, setReport] = useState<HandsFreeUsageReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setReport(await fetchHandsFreeUsage(DAYS));
    } catch (err) {
      const apiErr = err as ApiError;
      if (apiErr.status === 401 || apiErr.status === 403) {
        onUnauthorized();
        return;
      }
      // Si falla al actualizar, lo ya cargado se queda y el aviso sale encima.
      setError(apiErr.message || "No se pudo cargar el uso del modo manos libres");
    } finally {
      setLoading(false);
    }
  }, [onUnauthorized]);

  useEffect(() => {
    void load();
  }, [load]);

  const days = report?.days ?? [];
  const totals = totalsOf(days);
  const phrases = totals.commands + totals.unrecognized;
  const unrecognizedPct = phrases ? Math.round((totals.unrecognized / phrases) * 100) : 0;

  return (
    <section className="mt-6" aria-labelledby="admin-hands-free-heading">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
        <h2 id="admin-hands-free-heading" className="text-base sm:text-lg text-[#E0E0E0]">
          Modo manos libres
        </h2>
        <Button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="bg-[#2D2D2D] border border-[#3A3A3A] text-[#E0E0E0] hover:bg-[#3A3A3A] rounded-lg px-2.5 py-1.5 text-xs sm:text-sm min-h-9 disabled:opacity-50 transition-colors flex items-center gap-1.5"
          aria-label="Actualizar uso del modo manos libres"
        >
          <ArrowPathIcon className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} aria-hidden />
          Actualizar
        </Button>
      </div>
      <p className="mb-3 text-xs text-[#B0B0B0]">
        Solo en la app de Android, últimos {DAYS} días (UTC). Solo conteos: nunca se guarda lo que dijo nadie. Muchas
        frases no entendidas indican que hay que añadir palabras a los comandos.
      </p>

      {error && (
        <div role="alert" className="mb-3 flex flex-wrap items-center gap-3 text-sm text-red-400">
          <span>{error}</span>
          <RetryButton onClick={() => void load()} retrying={loading} />
        </div>
      )}

      {loading && !report && <p className="text-sm text-[#B0B0B0]">Cargando uso del modo manos libres…</p>}
      {report && days.length === 0 && report.users.total === 0 && (
        <p className="text-sm text-[#B0B0B0]">Nadie usó el modo manos libres en los últimos {DAYS} días.</p>
      )}
      {report && (days.length > 0 || report.users.total > 0) && (
        <>
          <div
            data-testid="hands-free-summary"
            className="rounded-xl border border-[#3A3A3A] bg-[#252525] p-3 text-sm space-y-1"
          >
            <p className="text-[#E0E0E0]">
              {plural(report.users.total, "persona lo activó", "personas lo activaron")} · {report.users.returning}{" "}
              volvieron a usarlo · {report.users.activeLast7Days} en los últimos 7 días
            </p>
            <p className="text-xs text-[#B0B0B0]">
              {plural(totals.sessions, "sesión", "sesiones")} · {totals.fromTip} desde el aviso (de{" "}
              {plural(totals.tipShown, "aviso mostrado", "avisos mostrados")})
            </p>
            <p className="text-xs text-[#B0B0B0]">
              {plural(totals.commands, "comando entendido", "comandos entendidos")} ·{" "}
              <span className={unrecognizedPct >= 30 ? "text-[#FFB020]" : undefined}>
                {plural(totals.unrecognized, "frase no entendida", "frases no entendidas")} ({unrecognizedPct} %)
              </span>
            </p>
            {(totals.permissionDenied > 0 || totals.unavailable > 0) && (
              <p className="text-xs text-[#FFB020]">
                Se apagó: {totals.permissionDenied} sin permiso de micrófono · {totals.unavailable} sin reconocimiento
                de voz
              </p>
            )}
          </div>
          <ul aria-label="Comandos usados" className="mt-2 flex flex-wrap gap-2 text-xs text-[#B0B0B0]">
            {totals.byCommand.map(({ label, count }) => (
              <li key={label} className="rounded-lg border border-[#3A3A3A] bg-[#252525] px-2 py-1">
                «{label}»: {count}
              </li>
            ))}
          </ul>
          {days.length > 0 && (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs text-[#B0B0B0]">
                <caption className="sr-only">Uso del modo manos libres por día</caption>
                <thead>
                  <tr className="text-[#E0E0E0]">
                    <th scope="col" className="py-1 pr-3 font-normal">
                      Día
                    </th>
                    <th scope="col" className="py-1 pr-3 font-normal">
                      Sesiones
                    </th>
                    <th scope="col" className="py-1 pr-3 font-normal">
                      Comandos
                    </th>
                    <th scope="col" className="py-1 font-normal">
                      No entendidos
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {days.map((day) => (
                    <tr key={day.date} className="border-t border-[#3A3A3A]">
                      <td className="py-1 pr-3">{formatDay(day.date)}</td>
                      <td className="py-1 pr-3">{day.sessions}</td>
                      <td className="py-1 pr-3">{commandsOf(day)}</td>
                      <td className="py-1">{day.unrecognized}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}
