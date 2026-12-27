import { useCallback, useEffect, useState } from "react";
import { ArrowPathIcon } from "@heroicons/react/24/outline";
import Button from "../Button";
import RetryButton from "../RetryButton";
import { fetchClientErrors, resolveClientError, type ClientErrorGroup } from "../../services/clientErrorApi";
import type { ApiError } from "../../utils/apiClient";

const SOURCE_LABEL: Record<ClientErrorGroup["source"], string> = {
  render: "Pantalla de error",
  error: "Error sin capturar",
  promise: "Promesa sin capturar",
};

function formatDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

const platformLabel = ({ platform, appVersion }: ClientErrorGroup) =>
  `${platform === "android" ? "Android" : "Web"}${appVersion ? ` ${appVersion}` : ""}`;

type ItemProps = {
  item: ClientErrorGroup;
  resolving: boolean;
  onResolve: (id: string) => void;
};

function ClientErrorItem({ item, resolving, onResolve }: ItemProps) {
  const [open, setOpen] = useState(false);
  const detailId = `client-error-${item._id}`;
  return (
    <li className="rounded-xl border border-[#3A3A3A] bg-[#252525] p-3">
      <p className="text-sm text-[#E0E0E0] break-words">{item.message}</p>
      <p className="mt-1 text-xs text-[#B0B0B0]">
        {platformLabel(item)} · {item.count} {item.count === 1 ? "vez" : "veces"} · última {formatDate(item.lastSeen)} ·{" "}
        {item.page}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls={detailId}
          className="min-h-9 px-3 rounded-lg border border-[#3A3A3A] text-xs text-[#E0E0E0] touch-manipulation"
        >
          Ver detalle
        </button>
        <button
          type="button"
          onClick={() => onResolve(item._id)}
          disabled={resolving}
          aria-label={`Marcar como resuelto: ${item.message}`}
          className="min-h-9 px-3 rounded-lg border border-[#34C759]/40 text-xs text-[#34C759] disabled:opacity-50 touch-manipulation"
        >
          {resolving ? "Marcando…" : "Marcar como resuelto"}
        </button>
      </div>
      {open && (
        <div id={detailId} className="mt-2 text-xs text-[#B0B0B0]">
          <p>
            {SOURCE_LABEL[item.source]} · desde {formatDate(item.firstSeen)}
          </p>
          {item.stack ? (
            <pre className="mt-1 overflow-x-auto whitespace-pre-wrap break-all rounded-lg bg-[#1A1A1A] p-2">
              {item.stack}
            </pre>
          ) : (
            <p className="mt-1">Sin stack.</p>
          )}
        </div>
      )}
    </li>
  );
}

type Props = {
  onUnauthorized: () => void;
};

/** Errores de la app en los dispositivos de los usuarios, agrupados (sin datos personales). */
export default function AdminClientErrorsSection({ onUnauthorized }: Props) {
  const [items, setItems] = useState<ClientErrorGroup[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [resolveError, setResolveError] = useState<string | null>(null);
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  const handleApiError = useCallback(
    (err: unknown, fallback: string, setMessage: (message: string) => void) => {
      const apiErr = err as ApiError;
      if (apiErr.status === 401 || apiErr.status === 403) {
        onUnauthorized();
        return;
      }
      setMessage(apiErr.message || fallback);
    },
    [onUnauthorized]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await fetchClientErrors());
    } catch (err) {
      // Si falla al actualizar, la lista ya cargada se queda y el aviso sale encima.
      handleApiError(err, "No se pudieron cargar los errores", setError);
    } finally {
      setLoading(false);
    }
  }, [handleApiError]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleResolve = async (id: string) => {
    setResolvingId(id);
    setResolveError(null);
    try {
      await resolveClientError(id);
      setItems((current) => current?.filter((item) => item._id !== id) ?? current);
    } catch (err) {
      handleApiError(err, "No se pudo marcar como resuelto", setResolveError);
    } finally {
      setResolvingId(null);
    }
  };

  return (
    <section className="mt-6" aria-labelledby="admin-client-errors-heading">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
        <h2 id="admin-client-errors-heading" className="text-base sm:text-lg text-[#E0E0E0]">
          Errores de la app
        </h2>
        <Button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="bg-[#2D2D2D] border border-[#3A3A3A] text-[#E0E0E0] hover:bg-[#3A3A3A] rounded-lg px-2.5 py-1.5 text-xs sm:text-sm min-h-9 disabled:opacity-50 transition-colors flex items-center gap-1.5"
          aria-label="Actualizar errores de la app"
        >
          <ArrowPathIcon className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} aria-hidden />
          Actualizar
        </Button>
      </div>
      <p className="mb-3 text-xs text-[#B0B0B0]">
        Fallos en los móviles y navegadores de los usuarios, agrupados y sin datos personales. Si uno nuevo se repite 5
        veces en un día, llega un aviso en GitHub; marcarlo como resuelto lo cierra.
      </p>

      {error && (
        <div role="alert" className="mb-3 flex flex-wrap items-center gap-3 text-sm text-red-400">
          <span>{error}</span>
          <RetryButton onClick={() => void load()} retrying={loading} />
        </div>
      )}
      {resolveError && (
        <p role="alert" className="mb-3 text-sm text-red-400">
          {resolveError}
        </p>
      )}

      {loading && !items && <p className="text-sm text-[#B0B0B0]">Cargando errores…</p>}
      {items && items.length === 0 && <p className="text-sm text-[#B0B0B0]">Sin errores en los últimos 30 días.</p>}
      {items && items.length > 0 && (
        <ul className="space-y-2">
          {items.map((item) => (
            <ClientErrorItem
              key={item._id}
              item={item}
              resolving={resolvingId === item._id}
              onResolve={(id) => void handleResolve(id)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
