import { RoutineData } from "../../models/Routine";

export const APP_NAME = "My Voice";

export type Exercise = RoutineData["days"][number]["exercises"][number];

export function slugify(name: string): string {
  return (
    name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .toLowerCase() || "rutina"
  );
}

function formatDurationValue(value: number, unit: "count" | "seconds"): string {
  if (unit !== "seconds") {
    return value === 1 ? "1 repetición" : `${value} repeticiones`;
  }
  if (value >= 3600) {
    const hours = Math.floor(value / 3600);
    const mins = Math.round((value % 3600) / 60);
    return mins > 0 ? `${hours} h ${mins} min` : `${hours} h`;
  }
  if (value >= 60) {
    const mins = Math.floor(value / 60);
    const secs = value % 60;
    return secs > 0 ? `${mins} min ${secs} seg` : `${mins} min`;
  }
  return `${value} seg`;
}

function formatRest(rest: string | undefined): string | null {
  if (!rest?.trim()) return null;
  const seconds = parseInt(rest, 10);
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  return formatDurationValue(seconds, "seconds");
}

export function describeExerciseVolume(exercise: Exercise): string {
  const sets = Math.max(1, exercise.sets ?? 1);
  const unit = exercise.repsUnit ?? "count";
  const perSet = formatDurationValue(exercise.reps ?? 0, unit);
  const rest = formatRest(exercise.rest);
  const timed = unit === "seconds";

  if (sets === 1) {
    const base = timed ? `1 bloque de ${perSet}` : `1 serie de ${perSet}`;
    return rest ? `${base} · descanso ${rest} después` : base;
  }

  const base = timed ? `${sets} series de ${perSet} c/u` : `${sets} series × ${perSet}`;
  return rest ? `${base} · descanso ${rest} entre series` : base;
}

/** Normaliza texto para PDF (evita caracteres que rompen el render de jsPDF). */
export function sanitizePdfText(text: string): string {
  return text
    .normalize("NFC")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u00A0/g, " ")
    .replace(/→/g, "->")
    .replace(/\s+/g, " ")
    .trim();
}

/** Convierte notas con flechas (->) en líneas cortas legibles. */
export function expandNotesToLines(raw: string): string[] {
  const text = sanitizePdfText(raw);
  if (!text.includes("->")) {
    return text
      .split(/(?<=\.)\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  const parts = text
    .split(/\s*->\s*/)
    .map((p) => p.trim())
    .filter(Boolean);
  const lines: string[] = [];
  let head = parts[0];
  const colonIdx = head.indexOf(":");

  if (colonIdx !== -1) {
    lines.push(head.slice(0, colonIdx + 1).trim());
    head = head
      .slice(colonIdx + 1)
      .trim()
      .replace(/\.$/, "");
    if (head) lines.push(`   1) ${head}`);
  } else {
    lines.push(head.replace(/\.$/, ""));
  }

  const startStep = colonIdx !== -1 ? 2 : 1;
  parts.slice(1).forEach((part, idx) => {
    const stepNum = startStep + idx;
    const isLast = idx === parts.length - 2;
    const dotSpace = part.indexOf(". ");

    if (isLast && dotSpace > 0) {
      lines.push(`   ${stepNum}) ${part.slice(0, dotSpace).trim()}`);
      const tail = part.slice(dotSpace + 1).trim();
      if (tail) lines.push(tail);
    } else {
      lines.push(`   ${stepNum}) ${part.replace(/\.$/, "")}`);
    }
  });

  return lines;
}

function buildExerciseSummary(exercise: Exercise, index: number): string[] {
  const lines: string[] = [];
  lines.push(`${index + 1}. ${exercise.name}`);
  lines.push(`   ${describeExerciseVolume(exercise)}`);

  if (exercise.weight > 0) {
    lines.push(`   Peso sugerido: ${exercise.weight} ${exercise.weightUnit ?? "kg"}`);
  }
  if (exercise.muscleGroup?.length) {
    lines.push(`   Músculos: ${exercise.muscleGroup.join(", ")}`);
  }
  if (exercise.circuitId?.trim()) {
    lines.push(`   Circuito: ${exercise.circuitId}`);
  }
  exercise.tips?.filter(Boolean).forEach((tip) => lines.push(`   • ${tip}`));
  if (exercise.notes?.trim()) {
    lines.push("   Nota:");
    expandNotesToLines(exercise.notes).forEach((noteLine) => lines.push(`   ${noteLine}`));
  }
  return lines;
}

export function buildRoutinePlainText(routine: RoutineData): string {
  const lines: string[] = [
    "══════════════════════════════════════",
    routine.name.toUpperCase(),
    `Plan de entrenamiento · ${APP_NAME}`,
    `Generado: ${new Date().toLocaleString("es-ES", { dateStyle: "long", timeStyle: "short" })}`,
    "══════════════════════════════════════",
    "",
  ];

  const days = routine.days ?? [];
  if (days.length === 0) {
    lines.push("Esta rutina aún no tiene días configurados.");
    return lines.join("\n");
  }

  days.forEach((day, dayIndex) => {
    lines.push(`▸ ${day.dayName || `Día ${dayIndex + 1}`}`);
    lines.push("──────────────────────────────────────");
    if (day.musclesWorked?.length) {
      lines.push(`Enfoque: ${day.musclesWorked.join(" · ")}`);
    }
    if (day.warmupOptions?.length) {
      lines.push(`Calentamiento sugerido: ${day.warmupOptions.join(" · ")}`);
    }
    if (day.explanation?.trim()) {
      lines.push(day.explanation.trim());
    }
    lines.push("");

    const exercises = day.exercises ?? [];
    if (exercises.length === 0) {
      lines.push("  (Sin ejercicios en este día)");
    } else {
      exercises.forEach((exercise, i) => {
        buildExerciseSummary(exercise, i).forEach((line) => lines.push(line));
        lines.push("");
      });
    }
    lines.push("");
  });

  return lines.join("\n").trim();
}
