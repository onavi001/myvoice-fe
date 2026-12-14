import { useEffect, useId, useState } from "react";
import { PencilIcon, LockClosedIcon } from "@heroicons/react/20/solid";
import Button from "../Button";
import { SmallLoader } from "../Loader";

/** El backend rechaza notas más largas. */
export const COACH_NOTES_MAX = 2000;

type Props = {
  clientName: string;
  notes: string;
  saving?: boolean;
  /** Guarda las notas; si falla, rechaza con el motivo para mostrarlo. */
  onSave: (notes: string) => Promise<void>;
};

/** Notas que solo ve el coach: no son las del perfil del cliente. */
export default function CoachPrivateNotesEditor({ clientName, notes, saving, onSave }: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(notes);
  const [error, setError] = useState<string | null>(null);
  const headingId = useId();
  const fieldId = useId();
  const noticeId = useId();

  useEffect(() => {
    if (!editing) setDraft(notes);
  }, [notes, editing]);

  const handleSave = async () => {
    setError(null);
    try {
      await onSave(draft);
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "No se pudieron guardar las notas privadas");
    }
  };

  const handleCancel = () => {
    setDraft(notes);
    setError(null);
    setEditing(false);
  };

  return (
    <section aria-labelledby={headingId} className="rounded-xl border border-[#3A3A3A] bg-[#252525] p-4 mb-4">
      <div className="flex items-center justify-between gap-2 mb-1">
        <h2 id={headingId} className="text-sm font-semibold text-[#E0E0E0] flex items-center gap-1.5">
          <LockClosedIcon className="w-4 h-4 text-[#888]" aria-hidden />
          Notas privadas
        </h2>
        {!editing && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            aria-label="Editar notas privadas"
            className="flex items-center gap-1 text-xs text-[#888] hover:text-[#E0E0E0] touch-manipulation min-h-9 px-2"
          >
            <PencilIcon className="w-4 h-4" aria-hidden />
            Editar
          </button>
        )}
      </div>
      <p id={noticeId} className="text-xs text-[#888] mb-3">
        Solo para ti: {clientName} no las ve.
      </p>

      {editing ? (
        <div className="space-y-2">
          <label htmlFor={fieldId} className="sr-only">
            Notas privadas
          </label>
          <textarea
            id={fieldId}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={COACH_NOTES_MAX}
            aria-describedby={noticeId}
            rows={4}
            placeholder="Observaciones, ajustes pendientes, recordatorios…"
            className="w-full px-3 py-2 rounded-lg bg-[#1A1A1A] border border-[#4A4A4A] text-sm text-[#E0E0E0] resize-none"
          />
          <p className="text-[10px] text-[#666] text-right tabular-nums">
            {draft.length}/{COACH_NOTES_MAX}
          </p>
          {error && (
            <p className="text-xs text-[#FF8A80]" role="alert">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <Button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving}
              className="flex-1 min-h-10 rounded-lg text-sm"
            >
              {saving ? <SmallLoader /> : "Guardar"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleCancel}
              disabled={saving}
              className="min-h-10 px-4 rounded-lg text-sm"
            >
              Cancelar
            </Button>
          </div>
        </div>
      ) : (
        <p className="text-sm text-[#E0E0E0] whitespace-pre-wrap break-words">
          {notes || <span className="text-[#888]">Sin notas privadas</span>}
        </p>
      )}
    </section>
  );
}
