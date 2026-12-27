import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const reportClientError = vi.fn<(error: unknown, source: string) => Promise<void>>(async () => {});
vi.mock("../utils/errorReporter", () => ({
  reportClientError: (error: unknown, source: string) => reportClientError(error, source),
}));

const { default: AppErrorBoundary } = await import("./AppErrorBoundary");

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function Broken(): never {
  throw new TypeError("pantalla rota");
}

describe("AppErrorBoundary", () => {
  it("muestra la pantalla de error y envía el error al registro", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    render(
      <AppErrorBoundary>
        <Broken />
      </AppErrorBoundary>
    );

    expect(screen.getByText("Algo salió mal")).toBeTruthy();
    expect(reportClientError).toHaveBeenCalledWith(expect.objectContaining({ message: "pantalla rota" }), "render");
  });
});
