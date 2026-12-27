import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiClient = vi.fn();
vi.mock("../../utils/apiClient", () => ({
  apiClient: (...args: unknown[]) => apiClient(...args),
  setUnauthorizedHandler: () => {},
}));

const { default: AdminClientErrorsSection } = await import("./AdminClientErrorsSection");

const sample = (overrides: Record<string, unknown> = {}) => ({
  _id: "e1",
  message: "TypeError: Cannot read properties of undefined (reading 'sets')",
  source: "render",
  stack: "at StarterLevelUpCard (assets/index.js:12:345)",
  page: "/routine/:id",
  platform: "android",
  appVersion: "1.1.35",
  count: 7,
  firstSeen: "2026-12-26T10:00:00.000Z",
  lastSeen: "2026-12-26T12:00:00.000Z",
  ...overrides,
});

afterEach(() => {
  cleanup();
});

beforeEach(() => {
  apiClient.mockReset();
});

describe("AdminClientErrorsSection", () => {
  it("muestra cargando y luego los errores con plataforma, versión y veces", async () => {
    let resolve: (value: unknown) => void = () => {};
    apiClient.mockReturnValueOnce(new Promise((r) => (resolve = r)));
    render(<AdminClientErrorsSection onUnauthorized={vi.fn()} />);

    expect(screen.getByText("Cargando errores…")).toBeTruthy();
    resolve({ errors: [sample()] });

    const item = await screen.findByRole("listitem");
    expect(apiClient).toHaveBeenCalledWith("/api/admin/client-errors");
    expect(item.textContent).toContain("Cannot read properties of undefined");
    expect(item.textContent).toContain("Android 1.1.35");
    expect(item.textContent).toContain("7 veces");
    expect(item.textContent).toContain("/routine/:id");
  });

  it("dice cuando no hay errores", async () => {
    apiClient.mockResolvedValueOnce({ errors: [] });
    render(<AdminClientErrorsSection onUnauthorized={vi.fn()} />);

    expect(await screen.findByText("Sin errores en los últimos 30 días.")).toBeTruthy();
  });

  it("muestra el stack al pulsar y marca un error como resuelto", async () => {
    const user = userEvent.setup();
    apiClient.mockResolvedValueOnce({
      errors: [
        sample(),
        sample({ _id: "e2", message: "Error: otro", platform: "web", appVersion: undefined, count: 1 }),
      ],
    });
    render(<AdminClientErrorsSection onUnauthorized={vi.fn()} />);
    const [first] = await screen.findAllByRole("listitem");

    const toggle = within(first).getByRole("button", { name: "Ver detalle" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    await user.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(within(first).getByText(/StarterLevelUpCard/)).toBeTruthy();

    apiClient.mockResolvedValueOnce(null);
    await user.click(within(first).getByRole("button", { name: /Marcar como resuelto/ }));

    expect(apiClient).toHaveBeenLastCalledWith("/api/admin/client-errors/e1", { method: "DELETE" });
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByRole("listitem").textContent).toContain("Web");
  });

  it("si falla al marcar como resuelto, deja el error y avisa", async () => {
    const user = userEvent.setup();
    apiClient.mockResolvedValueOnce({ errors: [sample()] });
    render(<AdminClientErrorsSection onUnauthorized={vi.fn()} />);
    await screen.findByRole("listitem");

    apiClient.mockRejectedValueOnce({ message: "Sin conexión", status: 0 });
    await user.click(screen.getByRole("button", { name: /Marcar como resuelto/ }));

    expect((await screen.findByRole("alert")).textContent).toBe("Sin conexión");
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
  });

  it("muestra el error de carga y avisa si la sesión ya no es de admin", async () => {
    apiClient.mockRejectedValueOnce({ message: "Error al obtener los errores de la app", status: 500 });
    render(<AdminClientErrorsSection onUnauthorized={vi.fn()} />);
    expect((await screen.findByRole("alert")).textContent).toContain("Error al obtener los errores de la app");

    cleanup();
    const onUnauthorized = vi.fn();
    apiClient.mockRejectedValueOnce({ message: "No autorizado", status: 403 });
    render(<AdminClientErrorsSection onUnauthorized={onUnauthorized} />);
    await vi.waitFor(() => expect(onUnauthorized).toHaveBeenCalled());
  });
});
