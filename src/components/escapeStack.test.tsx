import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RoutineData } from "../models/Routine";
import type { ProgressAchievement } from "../utils/progressAchievements";

const apiClient = vi.fn();
vi.mock("../utils/apiClient", () => ({
  apiClient: (...args: unknown[]) => apiClient(...args),
  setUnauthorizedHandler: () => {},
}));
vi.mock("../utils/shortBeep", () => ({ playTimerCue: vi.fn(), primeTimerAudio: vi.fn(async () => {}) }));

const { setupStore } = await import("../store");
const { useEscapeKey } = await import("../hooks/useEscapeKey");
const { default: WorkoutMode } = await import("./routine/WorkoutMode");
const { default: Timer } = await import("./Timer");
const { default: NavbarFeaturedMedal } = await import("./navbar/NavbarFeaturedMedal");
const { FeaturedMedalContext } = await import("../contexts/FeaturedMedalContext");

const pressEscape = () => fireEvent.keyDown(document, { key: "Escape" });

const routine = {
  _id: "r1",
  userId: "u1",
  name: "Fuerza",
  days: [
    {
      _id: "d1",
      dayName: "Lunes",
      musclesWorked: [],
      warmupOptions: [],
      explanation: "",
      exercises: [
        {
          _id: "e1",
          name: "Sentadilla",
          muscleGroup: ["Cuádriceps"],
          sets: 3,
          reps: 10,
          repsUnit: "count",
          weightUnit: "kg",
          weight: 0,
          rest: "60",
          tips: [],
          completed: false,
          videos: [],
        },
      ],
    },
  ],
} as unknown as RoutineData;

beforeEach(() => {
  apiClient.mockReset();
  // La búsqueda de videos queda pendiente, como una red lenta.
  apiClient.mockImplementation((url: string) =>
    url.startsWith("/api/videos?") ? new Promise(() => {}) : Promise.resolve({})
  );
});

afterEach(() => {
  cleanup();
});

function seededStore(data: RoutineData) {
  const store = setupStore();
  store.dispatch({ type: "user/setUser", payload: { user: { _id: "u1", role: "user" }, token: "t" } });
  store.dispatch({ type: "routine/fetchRoutines/fulfilled", payload: [data] });
  store.dispatch({ type: "routine/selectRoutine/fulfilled", payload: "r1" });
  return store;
}

describe("useEscapeKey", () => {
  it("only closes the dialog that was opened last", () => {
    const below = vi.fn();
    const above = vi.fn();
    renderHook(() => useEscapeKey(below));
    const top = renderHook(({ active }) => useEscapeKey(above, active), { initialProps: { active: true } });

    pressEscape();
    expect(above).toHaveBeenCalledTimes(1);
    expect(below).not.toHaveBeenCalled();

    top.rerender({ active: false });
    pressEscape();
    expect(above).toHaveBeenCalledTimes(1);
    expect(below).toHaveBeenCalledTimes(1);
  });
});

function renderWorkoutMode(onClose: () => void, data: RoutineData = routine) {
  const store = seededStore(data);
  return render(
    <Provider store={store}>
      <MemoryRouter>
        <WorkoutMode routine={data} day={data.days[0]} dayId="d1" onClose={onClose} />
      </MemoryRouter>
    </Provider>
  );
}

describe("WorkoutMode", () => {
  it("closes with Escape", () => {
    const onClose = vi.fn();
    renderWorkoutMode(onClose);
    pressEscape();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes only the muscles dialog when it is open on top", async () => {
    const onClose = vi.fn();
    renderWorkoutMode(onClose);
    await userEvent.click(screen.getByRole("button", { name: /Músculo/ }));
    screen.getByRole("dialog", { name: "Activación muscular" });

    pressEscape();
    expect(screen.queryByRole("dialog", { name: "Activación muscular" })).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("shows the empty day as a dialog that closes with Escape", () => {
    const onClose = vi.fn();
    const empty = { ...routine, days: [{ ...routine.days[0], exercises: [] }] } as unknown as RoutineData;
    renderWorkoutMode(onClose, empty);
    screen.getByRole("dialog", { name: "Lunes" });
    pressEscape();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("Timer", () => {
  it("stops with Escape", () => {
    vi.useFakeTimers();
    try {
      const onStop = vi.fn();
      render(<Timer sets={2} restTime={30} onComplete={vi.fn()} onStop={onStop} isActive />);
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      pressEscape();
      expect(onStop).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("NavbarFeaturedMedal", () => {
  it("closes the medal picker with Escape", async () => {
    const medals: ProgressAchievement[] = [
      { id: "first_routine", title: "Primera rutina", description: "", tier: "starter", unlocked: true },
      { id: "first_session", title: "Primera sesión", description: "", tier: "bronze", unlocked: true },
    ];
    render(
      <MemoryRouter>
        <FeaturedMedalContext.Provider
          value={{
            routineId: "r1",
            achievements: medals,
            unlockedAchievements: medals,
            featuredMedal: medals[0],
            setFeaturedMedalId: vi.fn(),
            isFeaturedInNavbar: () => false,
          }}
        >
          <NavbarFeaturedMedal />
        </FeaturedMedalContext.Provider>
      </MemoryRouter>
    );
    const toggle = screen.getByRole("button", { name: "Cambiar medalla en la barra" });
    await userEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");

    pressEscape();
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
  });
});
