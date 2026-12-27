import { useCallback, useEffect, useState } from "react";
import { ArrowPathIcon } from "@heroicons/react/24/outline";
import Button from "../Button";
import RetryButton from "../RetryButton";
import { fetchAiUsage, type AiModelUsage, type AiUsageDay, type AiUsageReport } from "../../services/aiCallStatsApi";
import type { ApiError } from "../../utils/apiClient";

const DAYS = 14;

/** La fecha viene en UTC (YYYY-MM-DD): se muestra tal cual, sin pasarla a la zona del teléfono. */
function formatDay(date: string) {
  const parsed = new Date(`${date}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString("es-ES", { day: "numeric", month: "short", timeZone: "UTC" });
}

function formatTime(iso: string | undefined) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
}

const requestsOf = (day: AiUsageDay) => day.requests.text.calls + day.requests.vision.calls;
const unansweredOf = (day: AiUsageDay) => day.requests.text.failed + day.requests.vision.failed;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Suma del cupo de los modelos de los que Groq dijo cuánto quedaba; null si de ninguno. */
function quotaOf(models: AiModelUsage[]) {
  const known = models.filter((m) => m.limitRequests !== undefined && m.remainingRequests !== undefined);
  if (known.length === 0) return null;
  return {
    remaining: known.reduce((sum, m) => sum + (m.remainingRequests ?? 0), 0),
    limit: known.reduce((sum, m) => sum + (m.limitRequests ?? 0), 0),
  };
}

function ModelItem({ item }: { item: AiModelUsage }) {
  const problems = [
    item.rateLimited ? `${item.rateLimited} sin cupo` : null,
    item.notFound ? `${item.notFound} modelo retirado` : null,
    item.failed ? plural(item.failed, "otro fallo", "otros fallos") : null,
  ].filter(Boolean);
  const hasQuota = item.limitRequests !== undefined && item.remainingRequests !== undefined;
  return (
    <li className="rounded-xl border border-[#3A3A3A] bg-[#252525] p-3">
      <p className="text-sm text-[#E0E0E0] break-all">{item.model}</p>
      <p className="mt-1 text-xs text-[#B0B0B0]">
        {plural(item.calls, "llamada", "llamadas")} · {item.ok} bien
        {problems.length > 0 && <span className="text-[#FFB020]"> · {problems.join(" · ")}</span>}
      </p>
      {hasQuota && (
        <p className="mt-1 text-xs text-[#B0B0B0]">
          Cupo: quedan {item.remainingRequests} de {item.limitRequests}
          {item.remainingAt ? ` (a las ${formatTime(item.remainingAt)})` : ""}
        </p>
      )}
    </li>
  );
}

function LatestDay({ day, maxRequests }: { day: AiUsageDay; maxRequests: number }) {
  const requests = requestsOf(day);
  const unanswered = unansweredOf(day);
  const quota = quotaOf(day.models);
  return (
    <div data-testid="ai-usage-latest" className="rounded-xl border border-[#3A3A3A] bg-[#252525] p-3 text-sm">
      <p className="text-[#E0E0E0]">
        {formatDay(day.date)}: {plural(requests, "petición", "peticiones")} ({day.requests.text.calls} de texto,{" "}
        {day.requests.vision.calls} con fotos) ·{" "}
        <span className={unanswered > 0 ? "text-[#FFB020]" : undefined}>{unanswered} sin respuesta</span>
      </p>
      {quota && (
        <p className="mt-1 text-xs text-[#B0B0B0]">
          Cupo diario que queda: {quota.remaining} de {quota.limit}
        </p>
      )}
      <p className="mt-1 text-xs text-[#B0B0B0]">Máximo en un día: {plural(maxRequests, "petición", "peticiones")}</p>
    </div>
  );
}

type Props = {
  onUnauthorized: () => void;
};

/** Uso de la IA de toda la app (Groq): peticiones, fallos por modelo y cupo que queda. Sin datos de usuarios. */
export default function AdminAiUsageSection({ onUnauthorized }: Props) {
  const [report, setReport] = useState<AiUsageReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setReport(await fetchAiUsage(DAYS));
    } catch (err) {
      const apiErr = err as ApiError;
      if (apiErr.status === 401 || apiErr.status === 403) {
        onUnauthorized();
        return;
      }
      // Si falla al actualizar, lo ya cargado se queda y el aviso sale encima.
      setError(apiErr.message || "No se pudo cargar el uso de la IA");
    } finally {
      setLoading(false);
    }
  }, [onUnauthorized]);

  useEffect(() => {
    void load();
  }, [load]);

  const days = report?.days ?? [];
  const latest = days[0];
  const maxRequests = days.reduce((max, day) => Math.max(max, requestsOf(day)), 0);

  return (
    <section className="mt-6" aria-labelledby="admin-ai-usage-heading">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
        <h2 id="admin-ai-usage-heading" className="text-base sm:text-lg text-[#E0E0E0]">
          Uso de la IA
        </h2>
        <Button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="bg-[#2D2D2D] border border-[#3A3A3A] text-[#E0E0E0] hover:bg-[#3A3A3A] rounded-lg px-2.5 py-1.5 text-xs sm:text-sm min-h-9 disabled:opacity-50 transition-colors flex items-center gap-1.5"
          aria-label="Actualizar uso de la IA"
        >
          <ArrowPathIcon className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} aria-hidden />
          Actualizar
        </Button>
      </div>
      <p className="mb-3 text-xs text-[#B0B0B0]">
        Peticiones de IA de toda la app por día (UTC). «Sin respuesta» son las que ningún modelo contestó y usaron el
        respaldo
        {report
          ? `; si hoy son al menos ${report.alert.minUnanswered} y el ${Math.round(report.alert.unansweredRatio * 100)} %, llega un aviso en GitHub`
          : ""}
        . El cupo es el que Groq informa en cada llamada.
      </p>

      {error && (
        <div role="alert" className="mb-3 flex flex-wrap items-center gap-3 text-sm text-red-400">
          <span>{error}</span>
          <RetryButton onClick={() => void load()} retrying={loading} />
        </div>
      )}

      {loading && !report && <p className="text-sm text-[#B0B0B0]">Cargando uso de la IA…</p>}
      {report && days.length === 0 && (
        <p className="text-sm text-[#B0B0B0]">Sin uso de la IA en los últimos {DAYS} días.</p>
      )}
      {latest && (
        <>
          <LatestDay day={latest} maxRequests={maxRequests} />
          {latest.models.length > 0 && (
            <ul aria-label="Modelos del último día" className="mt-2 space-y-2">
              {latest.models.map((item) => (
                <ModelItem key={item.model} item={item} />
              ))}
            </ul>
          )}
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs text-[#B0B0B0]">
              <caption className="sr-only">Peticiones de IA por día</caption>
              <thead>
                <tr className="text-[#E0E0E0]">
                  <th scope="col" className="py-1 pr-3 font-normal">
                    Día
                  </th>
                  <th scope="col" className="py-1 pr-3 font-normal">
                    Peticiones
                  </th>
                  <th scope="col" className="py-1 font-normal">
                    Sin respuesta
                  </th>
                </tr>
              </thead>
              <tbody>
                {days.map((day) => (
                  <tr key={day.date} className="border-t border-[#3A3A3A]">
                    <td className="py-1 pr-3">{formatDay(day.date)}</td>
                    <td className="py-1 pr-3">{requestsOf(day)}</td>
                    <td className={`py-1 ${unansweredOf(day) > 0 ? "text-[#FFB020]" : ""}`}>{unansweredOf(day)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
