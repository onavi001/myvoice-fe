import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiClient = vi.fn();
vi.mock("../../utils/apiClient", () => ({
  apiClient: (...args: unknown[]) => apiClient(...args),
  setUnauthorizedHandler: () => {},
}));

const { default: AdminHandsFreeSection } = await import("./AdminHandsFreeSection");

const day = (date: string, overrides: Record<string, unknown> = {}) => ({
  date,
  tipShown: 0,
  sessions: 0,
  fromTip: 0,
  commands: { done: 0, next: 0, previous: 0, repeat: 0, moreTime: 0 },
  unrecognized: 0,
  permissionDenied: 0,
  unavailable: 0,
  ...overrides,
});

const report = () => ({
  days: [
    day("2026-12-28", {
      tipShown: 6,
      sessions: 4,
      fromTip: 3,
      commands: { done: 10, next: 3, previous: 1, repeat: 0, moreTime: 2 },
      unrecognized: 4,
      permissionDenied: 1,
    }),
    day("2026-12-27", {
      tipShown: 4,
      sessions: 2,
      fromTip: 1,
      commands: { done: 4, next: 0, previous: 0, repeat: 1, moreTime: 0 },
      unavailable: 1,
    }),
  ],
  users: { total: 5, returning: 2, activeLast7Days: 4 },
});

afterEach(() => {
  cleanup();
});

beforeEach(() => {
  apiClient.mockReset();
});

describe("AdminHandsFreeSection", () => {
  it("muestra cargando y luego personas, totales, comandos e historial", async () => {
    let resolve: (value: unknown) => void = () => {};
    apiClient.mockReturnValueOnce(new Promise((r) => (resolve = r)));
    render(<AdminHandsFreeSection onUnauthorized={vi.fn()} />);

    expect(screen.getByText("Cargando uso del modo manos libres…")).toBeTruthy();
    resolve(report());

    const summary = await screen.findByTestId("hands-free-summary");
    expect(apiClient).toHaveBeenCalledWith("/api/admin/hands-free?days=30");
    expect(summary.textContent).toContain("5 personas lo activaron");
    expect(summary.textContent).toContain("2 volvieron a usarlo");
    expect(summary.textContent).toContain("4 en los últimos 7 días");
    // 6 sesiones; 4 de 10 avisos terminaron en «Probar ahora».
    expect(summary.textContent).toContain("6 sesiones");
    expect(summary.textContent).toContain("4 desde el aviso (de 10 avisos mostrados)");
    // 21 comandos entendidos y 4 frases no entendidas: 16 % de 25.
    expect(summary.textContent).toContain("21 comandos entendidos");
    expect(summary.textContent).toContain("4 frases no entendidas (16 %)");
    expect(summary.textContent).toContain("1 sin permiso de micrófono");
    expect(summary.textContent).toContain("1 sin reconocimiento de voz");

    const commands = within(screen.getByRole("list", { name: "Comandos usados" })).getAllByRole("listitem");
    expect(commands.map((item) => item.textContent)).toEqual([
      "«listo»: 14",
      "«siguiente»: 3",
      "«anterior»: 1",
      "«repite»: 1",
      "«más tiempo»: 2",
    ]);

    const rows = within(screen.getByRole("table")).getAllByRole("row");
    expect(rows).toHaveLength(3);
    expect(rows[1].textContent).toContain("4");
    expect(rows[1].textContent).toContain("16");
  });

  it("dice cuando todavía nadie lo usó", async () => {
    apiClient.mockResolvedValueOnce({ days: [], users: { total: 0, returning: 0, activeLast7Days: 0 } });
    render(<AdminHandsFreeSection onUnauthorized={vi.fn()} />);

    expect(await screen.findByText("Nadie usó el modo manos libres en los últimos 30 días.")).toBeTruthy();
  });

  it("muestra el error y vuelve a intentar", async () => {
    const user = userEvent.setup();
    apiClient.mockRejectedValueOnce(
      Object.assign(new Error("Error al obtener el uso del modo manos libres"), { status: 500 })
    );
    render(<AdminHandsFreeSection onUnauthorized={vi.fn()} />);

    expect((await screen.findByRole("alert")).textContent).toContain("Error al obtener el uso del modo manos libres");
    apiClient.mockResolvedValueOnce(report());
    await user.click(screen.getByRole("button", { name: /reintentar/i }));
    expect(await screen.findByTestId("hands-free-summary")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("si la sesión ya no es de admin avisa para salir", async () => {
    const onUnauthorized = vi.fn();
    apiClient.mockRejectedValueOnce(Object.assign(new Error("No autorizado"), { status: 403 }));
    render(<AdminHandsFreeSection onUnauthorized={onUnauthorized} />);

    await vi.waitFor(() => expect(onUnauthorized).toHaveBeenCalled());
  });
});
