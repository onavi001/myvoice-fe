// La app de Android ya no muestra anuncios: ningún texto los promete ni avisa de ellos.
import { cleanup, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@capacitor/core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@capacitor/core")>();
  return {
    ...actual,
    Capacitor: { ...actual.Capacitor, isNativePlatform: () => true, getPlatform: () => "android" },
  };
});

const { setupStore } = await import("../store");
const { default: ExerciseSecondaryActions } = await import("./routine/ExerciseSecondaryActions");
const { default: RegenerateExerciseVideosButton } = await import("./routine/RegenerateExerciseVideosButton");
const { default: FreemiumGateModal } = await import("./FreemiumGateModal");
const { freemiumBlockedMessage } = await import("../utils/freemium");

describe("Android sin anuncios", () => {
  afterEach(cleanup);

  it("regenerar videos no avisa de un anuncio", () => {
    const store = setupStore();
    render(
      <Provider store={store}>
        <MemoryRouter>
          <ExerciseSecondaryActions
            routineId="r1"
            dayId="d1"
            exerciseId="e1"
            exerciseName="Remo"
            onRegenerateExercise={() => {}}
          />
          <RegenerateExerciseVideosButton exerciseName="Remo" routineId="r1" dayId="d1" exerciseId="e1" />
        </MemoryRouter>
      </Provider>
    );
    expect(screen.getAllByRole("button").length).toBeGreaterThan(0);
    expect(screen.queryAllByText(/anuncio/i)).toHaveLength(0);
  });

  it("el límite del plan gratis no habla de anuncios", () => {
    render(<FreemiumGateModal feature="aiGenerate" onClose={() => {}} />);
    expect(screen.getByRole("dialog").textContent).not.toMatch(/anuncio/i);
    expect(freemiumBlockedMessage("aiGenerate")).not.toMatch(/anuncio/i);
  });
});
