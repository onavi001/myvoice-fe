import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiClient = vi.fn();
vi.mock("../../utils/apiClient", () => ({
  apiClient: (...args: unknown[]) => apiClient(...args),
  setUnauthorizedHandler: () => {},
}));

const { default: AdminAiUsageSection } = await import("./AdminAiUsageSection");

const report = () => ({
  days: [
    {
      date: "2026-12-28",
      requests: { text: { calls: 10, ok: 8, failed: 2 }, vision: { calls: 2, ok: 2, failed: 0 } },
      models: [
        {
          model: "openai/gpt-oss-120b",
          calls: 9,
          ok: 6,
          rateLimited: 3,
          notFound: 0,
          failed: 0,
          limitRequests: 100,
          remainingRequests: 0,
          remainingAt: "2026-12-28T15:00:00.000Z",
        },
        {
          model: "qwen/qwen3.8-27b",
          calls: 4,
          ok: 4,
          rateLimited: 0,
          notFound: 0,
          failed: 0,
          limitRequests: 100,
          remainingRequests: 96,
          remainingAt: "2026-12-28T15:10:00.000Z",
        },
      ],
    },
    {
      date: "2026-12-27",
      requests: { text: { calls: 30, ok: 30, failed: 0 }, vision: { calls: 0, ok: 0, failed: 0 } },
      models: [],
    },
  ],
  alert: { minUnanswered: 5, unansweredRatio: 0.2 },
});

afterEach(() => {
  cleanup();
});

beforeEach(() => {
  apiClient.mockReset();
});

describe("AdminAiUsageSection", () => {
  it("muestra cargando y luego el último día, los modelos con su cupo y el historial", async () => {
    let resolve: (value: unknown) => void = () => {};
    apiClient.mockReturnValueOnce(new Promise((r) => (resolve = r)));
    render(<AdminAiUsageSection onUnauthorized={vi.fn()} />);

    expect(screen.getByText("Cargando uso de la IA…")).toBeTruthy();
    resolve(report());

    const summary = await screen.findByTestId("ai-usage-latest");
    expect(apiClient).toHaveBeenCalledWith("/api/admin/ai-usage?days=14");
    expect(summary.textContent).toContain("12 peticiones");
    expect(summary.textContent).toContain("2 sin respuesta");
    // Cupo de todos los modelos según lo último que dijo Groq: 0 + 96 de 100 + 100.
    expect(summary.textContent).toContain("Cupo diario que queda: 96 de 200");
    expect(summary.textContent).toContain("Máximo en un día: 30 peticiones");

    const models = within(screen.getByRole("list", { name: "Modelos del último día" })).getAllByRole("listitem");
    expect(models[0].textContent).toContain("openai/gpt-oss-120b");
    expect(models[0].textContent).toContain("3 sin cupo");
    expect(models[0].textContent).toContain("quedan 0 de 100");

    const rows = within(screen.getByRole("table")).getAllByRole("row");
    // Encabezado + 2 días.
    expect(rows).toHaveLength(3);
    expect(rows[1].textContent).toContain("12");
    expect(rows[1].textContent).toContain("2");
    expect(rows[2].textContent).toContain("30");
  });

  it("dice cuando todavía no hay datos", async () => {
    apiClient.mockResolvedValueOnce({ days: [], alert: { minUnanswered: 5, unansweredRatio: 0.2 } });
    render(<AdminAiUsageSection onUnauthorized={vi.fn()} />);

    expect(await screen.findByText("Sin uso de la IA en los últimos 14 días.")).toBeTruthy();
  });

  it("muestra el error y vuelve a intentar", async () => {
    const user = userEvent.setup();
    apiClient.mockRejectedValueOnce(Object.assign(new Error("Error al obtener el uso de la IA"), { status: 500 }));
    render(<AdminAiUsageSection onUnauthorized={vi.fn()} />);

    expect((await screen.findByRole("alert")).textContent).toContain("Error al obtener el uso de la IA");
    apiClient.mockResolvedValueOnce(report());
    await user.click(screen.getByRole("button", { name: /reintentar/i }));
    expect(await screen.findByTestId("ai-usage-latest")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("si la sesión ya no es de admin avisa para salir", async () => {
    const onUnauthorized = vi.fn();
    apiClient.mockRejectedValueOnce(Object.assign(new Error("No autorizado"), { status: 403 }));
    render(<AdminAiUsageSection onUnauthorized={onUnauthorized} />);

    await vi.waitFor(() => expect(onUnauthorized).toHaveBeenCalled());
  });
});
