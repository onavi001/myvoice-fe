import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import RoutineAIDraftSummary from "./RoutineAIDraftSummary";
import type { RoutineData } from "../../models/Routine";

const day = (dayName: string, index: number) =>
  ({
    _id: `d${index}`,
    dayName,
    musclesWorked: ["Piernas"],
    warmupOptions: [],
    explanation: "",
    exercises: [],
  }) as unknown as RoutineData["days"][number];

const routine = (...names: string[]) =>
  ({ _id: "r1", name: "Ganar músculo", days: names.map(day) }) as unknown as RoutineData;

describe("RoutineAIDraftSummary", () => {
  afterEach(cleanup);

  it("no repite «Día 1» cuando el día no tiene otro nombre, y lo escribe con tilde", () => {
    render(<RoutineAIDraftSummary routine={routine("Dia 1", "Día 2")} />);

    expect(screen.getByRole("heading", { level: 3, name: "Día 1" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 3, name: "Día 2" })).toBeTruthy();
    expect(screen.getAllByText(/^D[ií]a 1$/)).toHaveLength(1);
    expect(screen.queryByText("Dia 1")).toBeNull();
  });

  it("con un nombre propio muestra el número del día y el nombre", () => {
    render(<RoutineAIDraftSummary routine={routine("Empuje")} />);

    expect(screen.getByText("Día 1")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 3, name: "Empuje" })).toBeTruthy();
  });
});
