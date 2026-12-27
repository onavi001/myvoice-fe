// Embudo de usuarios nuevos en el panel de admin.
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiClient = vi.fn();
vi.mock("../../utils/apiClient", () => ({
  apiClient: (...args: unknown[]) => apiClient(...args),
  setUnauthorizedHandler: () => {},
}));

const { default: AdminGrowthSection } = await import("./AdminGrowthSection");

const funnel = (weeks: number) => ({
  weeks,
  totals: { registered: 40, createdRoutine: 20, trained: 10, week2Eligible: 20, returnedWeek2: 5 },
  activeLast7Days: 7,
  starter: {
    plans: 20,
    firstWorkout: 15,
    threeWorkouts: 10,
    week2Eligible: 8,
    returnedWeek2: 4,
    leveledUp: 5,
    graduated: 2,
  },
  challenge: { joined: 10, trained: 8, halfway: 5, completed: 2, ended: 4 },
  cohorts: [
    { weekStart: "2026-12-07", registered: 25, createdRoutine: 12, trained: 6, week2Eligible: 20, returnedWeek2: 5 },
    { weekStart: "2026-12-14", registered: 15, createdRoutine: 8, trained: 4, week2Eligible: 0, returnedWeek2: 0 },
  ],
});

afterEach(cleanup);

describe("AdminGrowthSection", () => {
  beforeEach(() => apiClient.mockReset());

  it("muestra cada paso del embudo con su porcentaje", async () => {
    apiClient.mockResolvedValueOnce(funnel(8));
    render(<AdminGrowthSection onUnauthorized={vi.fn()} />);

    const steps = await screen.findByRole("list", { name: "Embudo de usuarios nuevos" });
    const text = within(steps)
      .getAllByRole("listitem")
      .map((li) => li.textContent);
    expect(text).toEqual([
      expect.stringMatching(/Se registraron.*40.*100 %/),
      expect.stringMatching(/Crearon una rutina.*20.*50 %/),
      expect.stringMatching(/Entrenaron.*10.*25 %/),
      expect.stringMatching(/Volvieron la 2.ª semana.*5 de 20.*25 %/),
    ]);
    expect(screen.getByText(/7 personas entrenaron en los últimos 7 días/)).toBeTruthy();
    expect(screen.getAllByRole("row")).toHaveLength(3);
    expect(apiClient).toHaveBeenCalledWith("/api/admin/growth?weeks=8");
  });

  it("muestra el embudo del plan de inicio", async () => {
    apiClient.mockResolvedValueOnce(funnel(8));
    render(<AdminGrowthSection onUnauthorized={vi.fn()} />);

    const steps = await screen.findByRole("list", { name: "Embudo del plan de inicio" });
    const text = within(steps)
      .getAllByRole("listitem")
      .map((li) => li.textContent);
    expect(text).toEqual([
      expect.stringMatching(/Crearon un plan de inicio.*20.*100 %/),
      expect.stringMatching(/Hicieron su primer entreno.*15.*75 %/),
      expect.stringMatching(/Llegaron a 3 entrenos.*10.*50 %/),
      expect.stringMatching(/Volvieron la 2.ª semana.*4 de 8.*50 %/),
      expect.stringMatching(/Subieron de nivel.*5.*25 %/),
      expect.stringMatching(/Se graduaron.*2.*10 %/),
    ]);
  });

  it("muestra el embudo del reto de 30 días; completar se mide sobre quien ya terminó sus 30 días", async () => {
    apiClient.mockResolvedValueOnce(funnel(8));
    render(<AdminGrowthSection onUnauthorized={vi.fn()} />);

    const steps = await screen.findByRole("list", { name: "Embudo del reto de 30 días" });
    const text = within(steps)
      .getAllByRole("listitem")
      .map((li) => li.textContent);
    expect(text).toEqual([
      expect.stringMatching(/Se apuntaron.*10.*100 %/),
      expect.stringMatching(/Entrenaron algún día.*8.*80 %/),
      expect.stringMatching(/Llegaron a la mitad.*5.*50 %/),
      expect.stringMatching(/Completaron el reto.*2 de 4.*50 %/),
    ]);
  });

  it("avisa si nadie se apuntó al reto, y no lo muestra si el servidor aún no lo envía", async () => {
    apiClient.mockResolvedValueOnce({
      ...funnel(8),
      challenge: { joined: 0, trained: 0, halfway: 0, completed: 0, ended: 0 },
    });
    render(<AdminGrowthSection onUnauthorized={vi.fn()} />);
    expect(await screen.findByText("Nadie se apuntó al reto en este periodo.")).toBeTruthy();
    cleanup();

    const { challenge: _omit, ...old } = funnel(8);
    void _omit;
    apiClient.mockResolvedValueOnce(old);
    render(<AdminGrowthSection onUnauthorized={vi.fn()} />);
    await screen.findByRole("list", { name: "Embudo de usuarios nuevos" });
    expect(screen.queryByText("Reto de 30 días")).toBeNull();
  });

  it("el plan de inicio se ve aunque nadie se registrara, y avisa si no hay planes", async () => {
    apiClient.mockResolvedValueOnce({
      ...funnel(8),
      totals: { registered: 0, createdRoutine: 0, trained: 0, week2Eligible: 0, returnedWeek2: 0 },
      cohorts: [],
    });
    render(<AdminGrowthSection onUnauthorized={vi.fn()} />);
    expect(await screen.findByRole("list", { name: "Embudo del plan de inicio" })).toBeTruthy();
    cleanup();

    apiClient.mockResolvedValueOnce({
      ...funnel(8),
      starter: { plans: 0, firstWorkout: 0, threeWorkouts: 0, week2Eligible: 0, returnedWeek2: 0, leveledUp: 0 },
    });
    render(<AdminGrowthSection onUnauthorized={vi.fn()} />);
    expect(await screen.findByText("Nadie creó un plan de inicio en este periodo.")).toBeTruthy();
  });

  it("cambia el periodo", async () => {
    apiClient.mockResolvedValueOnce(funnel(8)).mockResolvedValueOnce(funnel(4));
    render(<AdminGrowthSection onUnauthorized={vi.fn()} />);
    await screen.findByRole("list", { name: "Embudo de usuarios nuevos" });
    await userEvent.selectOptions(screen.getByLabelText("Periodo del embudo"), "4");
    expect(apiClient).toHaveBeenLastCalledWith("/api/admin/growth?weeks=4");
  });

  it("muestra un aviso si no hay usuarios nuevos", async () => {
    apiClient.mockResolvedValueOnce({
      ...funnel(8),
      totals: { registered: 0, createdRoutine: 0, trained: 0, week2Eligible: 0, returnedWeek2: 0 },
      cohorts: [],
    });
    render(<AdminGrowthSection onUnauthorized={vi.fn()} />);
    expect(await screen.findByText("Nadie se registró en este periodo.")).toBeTruthy();
  });

  it("muestra el error y permite reintentar", async () => {
    apiClient.mockRejectedValueOnce({ message: "Sin conexión", status: 0 }).mockResolvedValueOnce(funnel(8));
    render(<AdminGrowthSection onUnauthorized={vi.fn()} />);
    expect((await screen.findByRole("alert")).textContent).toContain("Sin conexión");
    await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByRole("list", { name: "Embudo de usuarios nuevos" })).toBeTruthy();
  });

  it("sin permiso avisa a la página", async () => {
    const onUnauthorized = vi.fn();
    apiClient.mockRejectedValueOnce({ message: "Prohibido", status: 403 });
    render(<AdminGrowthSection onUnauthorized={onUnauthorized} />);
    await vi.waitFor(() => expect(onUnauthorized).toHaveBeenCalled());
  });
});
