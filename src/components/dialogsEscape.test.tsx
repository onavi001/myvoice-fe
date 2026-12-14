import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { RoutineData } from "../models/Routine";
import {
  RoutineAiOnboardingContext,
  type RoutineAiOnboardingContextValue,
  type RoutineAiOnboardingStep,
} from "../contexts/RoutineAiOnboardingContext";
import BottomSheet from "./coach/BottomSheet";
import AssignRoutineSheet from "./coach/AssignRoutineSheet";
import FreemiumGateModal from "./FreemiumGateModal";
import RoutineAiOnboardingOverlay from "./onboarding/RoutineAiOnboardingOverlay";

vi.mock("./mascot/HappyCoach", () => ({ default: () => null }));

afterEach(cleanup);

const escape = () => fireEvent.keyDown(document, { key: "Escape" });

describe("BottomSheet", () => {
  it("se cierra con Escape solo si está abierta", () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <BottomSheet open={false} onClose={onClose} title="Hoja">
        <p>Contenido</p>
      </BottomSheet>
    );
    escape();
    expect(onClose).not.toHaveBeenCalled();
    rerender(
      <BottomSheet open onClose={onClose} title="Hoja">
        <p>Contenido</p>
      </BottomSheet>
    );
    escape();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("cada hoja se nombra con su propio título", () => {
    render(
      <>
        <BottomSheet open onClose={() => {}} title="Primera">
          <p>a</p>
        </BottomSheet>
        <BottomSheet open onClose={() => {}} title="Segunda">
          <p>b</p>
        </BottomSheet>
      </>
    );
    expect(screen.getByRole("dialog", { name: "Primera" })).toBeTruthy();
    expect(screen.getByRole("dialog", { name: "Segunda" })).toBeTruthy();
  });
});

describe("AssignRoutineSheet", () => {
  const routines = [{ _id: "t1", name: "Pierna", days: [] }] as unknown as RoutineData[];

  it("no se cierra mientras asigna, para que un error se pueda ver", async () => {
    const onClose = vi.fn();
    let fail: (e: Error) => void = () => {};
    const onAssign = vi.fn(() => new Promise<void>((_, reject) => (fail = reject)));
    const { rerender } = render(
      <MemoryRouter>
        <AssignRoutineSheet open onClose={onClose} routines={routines} assigning={false} onAssign={onAssign} />
      </MemoryRouter>
    );
    await userEvent.click(screen.getByRole("option", { name: /Pierna/ }));
    await userEvent.click(screen.getByRole("button", { name: "Asignar rutina" }));
    rerender(
      <MemoryRouter>
        <AssignRoutineSheet open onClose={onClose} routines={routines} assigning onAssign={onAssign} />
      </MemoryRouter>
    );

    escape();
    await userEvent.click(screen.getByRole("button", { name: "Cerrar" }));
    expect(onClose).not.toHaveBeenCalled();

    fail(new Error("El cliente ya no está en tu lista"));
    expect((await screen.findByRole("alert")).textContent).toBe("El cliente ya no está en tu lista");
  });
});

describe("FreemiumGateModal", () => {
  it("es un diálogo con nombre que se cierra con Escape", () => {
    const onClose = vi.fn();
    render(<FreemiumGateModal feature="aiGenerate" onClose={onClose} />);
    expect(screen.getByRole("dialog", { name: "Límite del plan gratis" })).toBeTruthy();
    escape();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("guía inicial", () => {
  function renderStep(step: RoutineAiOnboardingStep) {
    const ctx: RoutineAiOnboardingContextValue = {
      isActive: true,
      step,
      advance: vi.fn(),
      skip: vi.fn(),
      complete: vi.fn(),
      setDraftReady: vi.fn(),
    };
    render(
      <RoutineAiOnboardingContext.Provider value={ctx}>
        <RoutineAiOnboardingOverlay step={step} pathname="/routine" />
      </RoutineAiOnboardingContext.Provider>
    );
    return ctx;
  }

  it("Escape omite la guía", () => {
    const ctx = renderStep("welcome");
    escape();
    expect(ctx.skip).toHaveBeenCalledTimes(1);
  });

  it("la bienvenida es modal, pero los pasos que señalan algo de la pantalla no la ocultan", () => {
    renderStep("welcome");
    expect(screen.getByRole("dialog", { name: "¡Bienvenido a My Voice!" }).getAttribute("aria-modal")).toBe("true");
    cleanup();
    renderStep("fill-form");
    expect(screen.getByRole("dialog", { name: "Tu perfil de entrenamiento" }).hasAttribute("aria-modal")).toBe(false);
  });
});
