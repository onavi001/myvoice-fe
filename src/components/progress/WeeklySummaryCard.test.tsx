import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import WeeklySummaryCard from "./WeeklySummaryCard";

const summary = {
  thisWeek: { trainedDays: 3, exercisesDone: 12 },
  lastWeek: { trainedDays: 2, exercisesDone: 8 },
  records: [{ kind: "weight" as const, exerciseName: "Sentadilla", value: "25 kg × 10", previous: "22,5 kg × 10" }],
  daysLeft: 4,
  hasHistory: true,
};

describe("WeeklySummaryCard", () => {
  afterEach(cleanup);

  it("muestra la semana, la comparación y los récords", () => {
    render(<WeeklySummaryCard summary={summary} />);
    const card = screen.getByRole("region", { name: "Tu semana" });
    expect(card.textContent).toContain("3");
    expect(card.textContent).toContain("días entrenados");
    expect(card.textContent).toContain("12");
    expect(card.textContent).toContain("ejercicios hechos");
    expect(card.textContent).toContain("Semana pasada: 2 días · 8 ejercicios");
    expect(card.textContent).toContain("¡1 día más que la semana pasada!");
    expect(screen.getByRole("listitem").textContent).toContain("Sentadilla: 25 kg × 10 (antes 22,5 kg × 10)");
  });

  it("en singular y sin récords no muestra la lista", () => {
    render(<WeeklySummaryCard summary={{ ...summary, thisWeek: { trainedDays: 1, exercisesDone: 1 }, records: [] }} />);
    const card = screen.getByRole("region", { name: "Tu semana" });
    expect(card.textContent).toContain("día entrenado");
    expect(card.textContent).toContain("ejercicio hecho");
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("sin historial no se muestra", () => {
    render(<WeeklySummaryCard summary={{ ...summary, hasHistory: false }} />);
    expect(screen.queryByRole("region", { name: "Tu semana" })).toBeNull();
  });
});
