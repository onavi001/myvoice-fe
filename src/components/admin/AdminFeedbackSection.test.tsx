import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiClient = vi.fn();
vi.mock("../../utils/apiClient", () => ({
  apiClient: (...args: unknown[]) => apiClient(...args),
  setUnauthorizedHandler: () => {},
}));

const { default: AdminFeedbackSection } = await import("./AdminFeedbackSection");

afterEach(() => {
  cleanup();
});

describe("AdminFeedbackSection", () => {
  beforeEach(() => {
    apiClient.mockReset();
  });

  it("keeps the loaded comments when a refresh fails", async () => {
    const user = userEvent.setup();
    apiClient.mockResolvedValueOnce([
      {
        id: "f1",
        userId: "u1",
        username: "ana",
        category: "idea",
        message: "Modo oscuro",
        status: "new",
        createdAt: "2026-12-01T10:00:00.000Z",
      },
    ]);
    render(<AdminFeedbackSection onUnauthorized={vi.fn()} />);
    await screen.findByText("Modo oscuro");

    apiClient.mockRejectedValueOnce({ message: "Sin conexión", status: 0 });
    await user.click(screen.getByRole("button", { name: "Actualizar comentarios" }));

    expect((await screen.findByRole("alert")).textContent).toBe("Sin conexión");
    expect(screen.getByText("Modo oscuro")).toBeTruthy();
  });
});
