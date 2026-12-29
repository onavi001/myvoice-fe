import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let native = true;
vi.mock("@capacitor/core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@capacitor/core")>();
  return {
    ...actual,
    Capacitor: {
      ...actual.Capacitor,
      isNativePlatform: () => native,
      getPlatform: () => (native ? "android" : "web"),
    },
  };
});

const requestReview = vi.fn<() => Promise<void>>();
vi.mock("@capacitor-community/in-app-review", () => ({
  InAppReview: { requestReview: () => requestReview() },
}));
vi.mock("../utils/voiceCoach", () => ({ speak: () => {}, recordLine: () => "" }));
vi.mock("../components/routine/InviteFriendButton", () => ({ default: () => null }));
vi.mock("../components/mascot/HappyCoach", () => ({ default: () => null }));

const { RoutineDayCompleteProvider } = await import("./RoutineDayCompleteProvider");
const { useRoutineDayCompleteNotify } = await import("./RoutineDayCompleteContext");
const { REVIEW_PROMPT_KEY, REVIEW_MIN_WORKOUTS, REVIEW_RETRY_DAYS } = await import("../utils/reviewPrompt");

const DAY_MS = 24 * 60 * 60 * 1000;

function Finisher() {
  const notify = useRoutineDayCompleteNotify();
  return (
    <button type="button" onClick={() => notify?.({ dayName: "Pierna", exerciseCount: 5 })}>
      terminar
    </button>
  );
}

const flush = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));

async function finishWorkout() {
  fireEvent.click(screen.getByText("terminar"));
  fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
  await flush();
}

beforeEach(() => {
  native = true;
  localStorage.clear();
  requestReview.mockReset();
  requestReview.mockResolvedValue(undefined);
  render(
    <RoutineDayCompleteProvider>
      <Finisher />
    </RoutineDayCompleteProvider>
  );
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("aviso de reseña en Play Store", () => {
  it("lo pide al cerrar la felicitación del tercer entreno terminado, no antes", async () => {
    expect(REVIEW_MIN_WORKOUTS).toBe(3);
    await finishWorkout();
    await finishWorkout();
    expect(requestReview).not.toHaveBeenCalled();

    await finishWorkout();
    expect(requestReview).toHaveBeenCalledTimes(1);
  });

  it("no lo vuelve a pedir hasta que pasen los días de espera", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-01-10T18:00:00Z"));
    for (let i = 0; i < 3; i++) await finishWorkout();
    expect(requestReview).toHaveBeenCalledTimes(1);

    vi.setSystemTime(new Date(Date.now() + (REVIEW_RETRY_DAYS - 1) * DAY_MS));
    await finishWorkout();
    expect(requestReview).toHaveBeenCalledTimes(1);

    vi.setSystemTime(new Date(Date.now() + 2 * DAY_MS));
    await finishWorkout();
    expect(requestReview).toHaveBeenCalledTimes(2);
  });

  it("no lo pide en la web", async () => {
    native = false;
    for (let i = 0; i < 4; i++) await finishWorkout();
    expect(requestReview).not.toHaveBeenCalled();
  });

  it("si Google Play falla no rompe nada ni reintenta en el siguiente entreno", async () => {
    requestReview.mockRejectedValue(new Error("Request review task Failed"));
    for (let i = 0; i < 3; i++) await finishWorkout();
    expect(requestReview).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();

    await finishWorkout();
    expect(requestReview).toHaveBeenCalledTimes(1);
  });

  it("se guarda en el dispositivo y sobrevive a datos dañados", async () => {
    localStorage.setItem(REVIEW_PROMPT_KEY, "{no es json");
    for (let i = 0; i < 3; i++) await finishWorkout();
    expect(requestReview).toHaveBeenCalledTimes(1);
    const saved = JSON.parse(localStorage.getItem(REVIEW_PROMPT_KEY) ?? "{}") as { workouts: number };
    expect(saved.workouts).toBe(3);
  });
});
