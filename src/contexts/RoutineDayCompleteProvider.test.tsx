import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useContext } from "react";

const speak = vi.fn();
vi.mock("../utils/voiceCoach", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../utils/voiceCoach")>()),
  speak: (...args: unknown[]) => speak(...args),
}));
vi.mock("../components/mascot/HappyCoach", () => ({ default: () => null }));

const { RoutineDayCompleteProvider } = await import("./RoutineDayCompleteProvider");
const { RoutineDayCompleteContext } = await import("./RoutineDayCompleteContext");

function Trigger() {
  const ctx = useContext(RoutineDayCompleteContext);
  return (
    <button
      type="button"
      onClick={() =>
        ctx?.notifyPersonalRecord({ kind: "weight", exerciseName: "Sentadilla", value: "60 kg × 8", previous: "55 kg" })
      }
    >
      récord
    </button>
  );
}

afterEach(cleanup);

describe("RoutineDayCompleteProvider", () => {
  it("shows the record toast and Happy says it out loud", () => {
    render(
      <RoutineDayCompleteProvider>
        <Trigger />
      </RoutineDayCompleteProvider>
    );
    act(() => screen.getByRole("button", { name: "récord" }).click());
    expect(screen.getByRole("status").textContent).toContain("¡Nuevo récord de peso!");
    expect(speak).toHaveBeenCalledWith("¡Nuevo récord en Sentadilla! 60 kilos por 8.");
  });
});
