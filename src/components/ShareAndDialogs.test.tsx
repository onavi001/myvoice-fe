import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SharePngResult } from "../utils/shareImage/sharePngBlob";
import type { RoutineData } from "../models/Routine";

const share = { routine: vi.fn(), medal: vi.fn() };
vi.mock("../utils/routineShare/shareRoutineCompletion", () => ({
  shareRoutineCompletion: (...a: unknown[]) => share.routine(...a),
}));
vi.mock("../utils/medalShare/shareMedalAchievement", () => ({
  shareMedalAchievement: (...a: unknown[]) => share.medal(...a),
}));
vi.mock("./mascot/HappyCoach", () => ({ default: () => null }));

const { default: RoutineCompleteCelebrate } = await import("./routine/RoutineCompleteCelebrate");
const { default: MedalShareButton } = await import("./progress/MedalShareButton");
const { default: ModelWorkoutModal } = await import("./ModelWorkoutModal");
const { default: Modal } = await import("./Modal");
const { default: ExerciseList } = await import("./routine/ExerciseList");

const medal = { id: "m1", title: "Primera sesión", description: "", tier: "bronze", unlocked: true } as const;

beforeEach(() => {
  share.routine.mockReset();
  share.medal.mockReset();
});
afterEach(cleanup);

describe("compartir imagen", () => {
  const cases: [string, () => void, string, (r: SharePngResult) => void][] = [
    [
      "felicitación de rutina",
      () => render(<RoutineCompleteCelebrate dayName="Lunes" exerciseCount={3} onDismiss={() => {}} />),
      "Compartir rutina completada",
      (r) => share.routine.mockResolvedValue(r),
    ],
    [
      "medalla",
      () => render(<MedalShareButton achievement={medal} />),
      "Compartir medalla Primera sesión",
      (r) => share.medal.mockResolvedValue(r),
    ],
  ];

  for (const [name, renderIt, button, resolveWith] of cases) {
    it(`${name}: un error se anuncia como error, no como éxito`, async () => {
      resolveWith({ ok: false, method: "error", message: "No se pudo compartir la imagen: sin espacio" });
      renderIt();
      await userEvent.click(screen.getByRole("button", { name: button }));
      expect((await screen.findByRole("alert")).textContent).toBe("No se pudo compartir la imagen: sin espacio");
      expect(screen.queryByRole("status")).toBeNull();
    });

    it(`${name}: una descarga se confirma como éxito`, async () => {
      resolveWith({ ok: true, method: "download" });
      renderIt();
      await userEvent.click(screen.getByRole("button", { name: button }));
      expect((await screen.findByRole("status")).textContent).toContain("Imagen guardada");
      expect(screen.queryByRole("alert")).toBeNull();
    });

    it(`${name}: cancelar no muestra mensaje`, async () => {
      resolveWith({ ok: false, method: "cancelled" });
      renderIt();
      await userEvent.click(screen.getByRole("button", { name: button }));
      await vi.waitFor(() => expect(screen.getByRole("button", { name: button }).hasAttribute("disabled")).toBe(false));
      expect(screen.queryByRole("alert")).toBeNull();
      expect(screen.queryByRole("status")).toBeNull();
    });
  }
});

describe("diálogos", () => {
  it("la felicitación se cierra con Escape", () => {
    const onDismiss = vi.fn();
    render(<RoutineCompleteCelebrate dayName="Lunes" exerciseCount={3} onDismiss={onDismiss} />);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("el modelo de músculos es un diálogo con nombre, botón de cerrar etiquetado y se cierra con Escape", async () => {
    const onClose = vi.fn();
    render(<ModelWorkoutModal isOpen onClose={onClose} musclesToShow={["Pecho"]} />);
    expect(screen.getByRole("dialog", { name: "Activación muscular" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Cerrar" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("el modal compartido se cierra con Escape solo si está abierto", () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <Modal isOpen={false} onClose={onClose}>
        <p>Contenido</p>
      </Modal>
    );
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
    rerender(
      <Modal isOpen onClose={onClose}>
        <p>Contenido</p>
      </Modal>
    );
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("ExerciseList", () => {
  const day = (overrides: Partial<RoutineData["days"][number]>) =>
    ({
      _id: "d1",
      dayName: "Lunes",
      musclesWorked: [],
      warmupOptions: [],
      explanation: "",
      exercises: [],
      ...overrides,
    }) as unknown as RoutineData["days"][number];

  it("un día sin ejercicios explica qué hacer en vez de quedar vacío", () => {
    render(
      <MemoryRouter>
        <ExerciseList day={day({})} routineId="r1" dayId="d1" onGenerateExercise={() => {}} />
      </MemoryRouter>
    );
    expect(screen.getByText("Este día todavía no tiene ejercicios.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Editar rutina" }).getAttribute("href")).toBe("/routine-edit/r1");
  });

  it("el botón de músculos indica que abre un diálogo y no aparece sin músculos", () => {
    const { rerender } = render(
      <MemoryRouter>
        <ExerciseList
          day={day({ warmupOptions: ["Movilidad de hombros"] })}
          routineId="r1"
          dayId="d1"
          onGenerateExercise={() => {}}
        />
      </MemoryRouter>
    );
    expect(screen.getByText("Movilidad de hombros")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Ver músculos en el modelo" })).toBeNull();
    rerender(
      <MemoryRouter>
        <ExerciseList day={day({ musclesWorked: ["Pecho"] })} routineId="r1" dayId="d1" onGenerateExercise={() => {}} />
      </MemoryRouter>
    );
    const button = screen.getByRole("button", { name: "Ver músculos en el modelo" });
    expect(button.getAttribute("aria-haspopup")).toBe("dialog");
    fireEvent.click(button);
    expect(screen.getByRole("dialog", { name: "Activación muscular" })).toBeTruthy();
  });
});

describe("felicitación de rutina", () => {
  it("invita a alguien a entrenar contigo", () => {
    render(<RoutineCompleteCelebrate dayName="Lunes" exerciseCount={3} onDismiss={() => {}} />);
    expect(screen.getByRole("button", { name: "Invitar a alguien a entrenar conmigo" })).toBeTruthy();
  });
});
