import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RoutineData } from "../../models/Routine";

const apiClient = vi.fn();
vi.mock("../../utils/apiClient", () => ({
  apiClient: (...args: unknown[]) => apiClient(...args),
  setUnauthorizedHandler: () => {},
}));
vi.mock("../../utils/shortBeep", () => ({ playTimerCue: vi.fn(), primeTimerAudio: vi.fn(async () => {}) }));

const { setupStore } = await import("../../store");
const { default: WorkoutMode } = await import("./WorkoutMode");
const { default: ExerciseCard } = await import("./ExerciseCard");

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

const videoSearches = () => apiClient.mock.calls.filter(([url]) => String(url).startsWith("/api/videos?"));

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

describe("video search for an exercise without videos", () => {
  it("runs once in workout mode", async () => {
    renderWorkoutMode(vi.fn());
    await act(async () => {});
    expect(videoSearches()).toHaveLength(1);
  });

  it("runs once when an exercise card is expanded", async () => {
    const store = seededStore(routine);
    render(
      <Provider store={store}>
        <MemoryRouter>
          <ExerciseCard
            exercise={routine.days[0].exercises[0]}
            routineId="r1"
            dayId="d1"
            exerciseId="e1"
            onGenerateExercise={vi.fn()}
          />
        </MemoryRouter>
      </Provider>
    );
    await userEvent.click(screen.getByRole("button", { name: /Sentadilla/ }));
    await act(async () => {});
    expect(videoSearches()).toHaveLength(1);
  });
});
