import { useEffect, useId, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import type { AppDispatch, RootState } from "../../store";
import { fetchChallenge, leaveChallenge, startChallenge } from "../../store/challengeSlice";
import { selectProgressEntries } from "../../store/selectors";
import {
  CHALLENGE_INVITE_HIDDEN_KEY,
  challengeMessage,
  challengeStatus,
  type ChallengeDay,
  type ChallengeStatus,
} from "../../utils/challenge";
import { requestNudgePermission } from "../../utils/firstWeekNudges";
import type { ProgressAchievement } from "../../utils/progressAchievements";
import MedalShareButton from "../progress/MedalShareButton";

/** «Ahora no» esconde la invitación unos días; luego se vuelve a ofrecer. */
const INVITE_SNOOZE_MS = 14 * 24 * 60 * 60 * 1000;

const CHALLENGE_MEDAL: ProgressAchievement = {
  id: "challenge_30",
  title: "Reto de 30 días",
  description: "Entrené 12 días en 30 días",
  tier: "gold",
  unlocked: true,
};

function inviteHidden(): boolean {
  const at = Number(localStorage.getItem(CHALLENGE_INVITE_HIDDEN_KEY));
  return Number.isFinite(at) && at > 0 && Date.now() - at < INVITE_SNOOZE_MS;
}

const selectChallengeState = (state: RootState) => state.challenge;

const primaryButton =
  "min-h-11 px-4 rounded-xl bg-[#34C759] text-black text-sm font-semibold disabled:opacity-60 touch-manipulation";
const secondaryButton =
  "min-h-11 px-4 rounded-xl border border-[#3A3A3A] text-sm text-[#E0E0E0] disabled:opacity-60 touch-manipulation";

function dayLabel(day: ChallengeDay): string {
  if (day.trained) return `Día ${day.dayNumber}: entrenado`;
  if (day.today) return `Día ${day.dayNumber}: hoy, sin entrenar`;
  return `Día ${day.dayNumber}: ${day.future ? "por venir" : "sin entrenar"}`;
}

function ChallengeCalendar({ calendar }: { calendar: ChallengeDay[] }) {
  return (
    <ol aria-label="Calendario del reto" className="mt-3 grid grid-cols-10 gap-1">
      {calendar.map((day) => (
        <li
          key={day.key}
          aria-label={dayLabel(day)}
          className={`flex aspect-square items-center justify-center rounded-md text-[10px] ${
            day.trained
              ? "bg-[#34C759] text-black font-bold"
              : day.future
                ? "bg-[#2D2D2D] text-[#666]"
                : "bg-[#3A3A3A] text-[#B0B0B0]"
          } ${day.today ? "ring-2 ring-[#FFD700]" : ""}`}
        >
          {day.dayNumber}
        </li>
      ))}
    </ol>
  );
}

function ChallengeProgress({ status }: { status: ChallengeStatus }) {
  const pct = Math.min(100, Math.round((status.trainedCount / status.goal) * 100));
  return (
    <div
      role="progressbar"
      aria-label="Días entrenados del reto"
      aria-valuemin={0}
      aria-valuemax={status.goal}
      aria-valuenow={Math.min(status.trainedCount, status.goal)}
      className="mt-2 h-2.5 w-full rounded-full bg-[#4A4A4A]"
    >
      <div className="h-2.5 rounded-full bg-[#34C759]" style={{ width: `${pct}%` }} />
    </div>
  );
}

type Props = {
  /** No invitar (p. ej. mientras se muestra la tarjeta del primer entreno). Un reto empezado se ve igual. */
  hideInvite?: boolean;
};

/**
 * «Reto de 30 días»: entrenar 12 días distintos en 30 desde que te apuntas. La cuenta sale del mismo historial que
 * las medallas, así que cualquier ejercicio marcado de cualquier rutina suma al momento.
 */
export default function ChallengeCard({ hideInvite = false }: Props) {
  const dispatch = useDispatch<AppDispatch>();
  const headingId = useId();
  const { challenge, loaded, saving, actionError } = useSelector(selectChallengeState);
  const progress = useSelector(selectProgressEntries);
  const [hidden, setHidden] = useState(inviteHidden);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);

  useEffect(() => {
    void dispatch(fetchChallenge());
  }, [dispatch]);

  const status = useMemo(() => (challenge ? challengeStatus(challenge, progress) : null), [challenge, progress]);

  const handleStart = async () => {
    setCalendarOpen(false);
    const result = await dispatch(startChallenge());
    // Acaba de decidir que quiere el reto: buen momento para pedir permiso de avisos (Android 13+).
    if (startChallenge.fulfilled.match(result)) {
      requestNudgePermission().catch(() => {
        /* Sin permiso no hay avisos; el reto funciona igual. */
      });
    }
  };

  const handleLeave = async () => {
    const result = await dispatch(leaveChallenge());
    if (leaveChallenge.fulfilled.match(result)) {
      // Quien deja el reto no quiere que se le vuelva a ofrecer enseguida.
      localStorage.setItem(CHALLENGE_INVITE_HIDDEN_KEY, String(Date.now()));
      setHidden(true);
      setConfirmLeave(false);
    }
  };

  // Hasta saber si ya está apuntado no se muestra nada (ni la invitación, para no parpadear).
  if (!loaded) return null;

  const errorMessage = actionError && (
    <p role="alert" className="mt-2 text-sm text-[#FF8A80]">
      {actionError}
    </p>
  );

  if (!challenge || !status) {
    if (hideInvite || hidden) return null;
    return (
      <section aria-labelledby={headingId} className="mb-3 rounded-xl border border-[#34C759]/40 bg-[#1a2e1f] p-3">
        <h2 id={headingId} className="text-sm font-bold text-[#34C759]">
          Reto de 30 días
        </h2>
        <p className="mt-1 text-sm text-[#E0E0E0]">
          Entrena 12 días en los próximos 30, unas 3 veces por semana. Nosotros llevamos la cuenta.
        </p>
        {errorMessage}
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => void handleStart()} disabled={saving} className={primaryButton}>
            {saving ? "Empezando…" : "Empezar el reto"}
          </button>
          <button
            type="button"
            onClick={() => {
              localStorage.setItem(CHALLENGE_INVITE_HIDDEN_KEY, String(Date.now()));
              setHidden(true);
            }}
            className={secondaryButton}
          >
            Ahora no
          </button>
        </div>
      </section>
    );
  }

  const finished = status.completed || status.ended;

  return (
    <section aria-labelledby={headingId} className="mb-3 rounded-xl border border-[#34C759]/40 bg-[#1a2e1f] p-3">
      <h2 id={headingId} className="text-sm font-bold text-[#34C759]">
        Reto de 30 días
      </h2>
      {!finished && (
        <p className="mt-1 text-xs text-[#B0B0B0]">
          Día {status.dayNumber} de {status.days} · {status.trainedCount} de {status.goal} días
        </p>
      )}
      <ChallengeProgress status={status} />
      <p className="mt-2 text-sm text-[#E0E0E0]">{challengeMessage(status)}</p>
      {errorMessage}

      {status.completed && <MedalShareButton achievement={CHALLENGE_MEDAL} className="mt-3" />}

      <div className="mt-3 flex flex-wrap gap-2">
        {finished ? (
          <>
            <button type="button" onClick={() => void handleStart()} disabled={saving} className={primaryButton}>
              {status.completed ? "Empezar otro reto" : "Empezar de nuevo"}
            </button>
            <button type="button" onClick={() => void handleLeave()} disabled={saving} className={secondaryButton}>
              Cerrar el reto
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setCalendarOpen((open) => !open)}
            aria-expanded={calendarOpen}
            className={secondaryButton}
          >
            Ver calendario
          </button>
        )}
      </div>

      {calendarOpen && !finished && (
        <>
          <ChallengeCalendar calendar={status.calendar} />
          <div className="mt-3">
            {confirmLeave ? (
              <div className="flex flex-wrap items-center gap-2 text-sm text-[#E0E0E0]">
                <span>¿Seguro? Perderás la cuenta del reto.</span>
                <button type="button" onClick={() => void handleLeave()} disabled={saving} className={secondaryButton}>
                  Sí, dejarlo
                </button>
                <button type="button" onClick={() => setConfirmLeave(false)} className={secondaryButton}>
                  No
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmLeave(true)}
                className="text-xs text-[#B0B0B0] underline touch-manipulation min-h-9"
              >
                Dejar el reto
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
