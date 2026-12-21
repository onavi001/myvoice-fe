import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import GenerationProgress from "./GenerationProgress";
import { GENERATE_MESSAGES } from "./generationMessages";

describe("GenerationProgress", () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("va contando lo que hace la IA y se queda en el último mensaje", () => {
    vi.useFakeTimers();
    render(<GenerationProgress messages={GENERATE_MESSAGES} />);
    const status = screen.getByRole("status", { name: "Generando tu rutina" });
    expect(status.textContent).toContain(GENERATE_MESSAGES[0]);

    act(() => vi.advanceTimersByTime(4_500));
    expect(status.textContent).toContain(GENERATE_MESSAGES[1]);

    act(() => vi.advanceTimersByTime(120_000));
    expect(status.textContent).toContain(GENERATE_MESSAGES[GENERATE_MESSAGES.length - 1]);
  });
});
