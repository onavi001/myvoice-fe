import { configureStore } from "@reduxjs/toolkit";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RoutineData } from "../models/Routine";
import type { MyCoachOverview } from "../types/coach";

const apiClient = vi.fn();
vi.mock("../utils/apiClient", () => ({ apiClient: (...args: unknown[]) => apiClient(...args) }));

const { default: userReducer } = await import("../store/userSlice");
const { default: coachReducer } = await import("../store/coachSlice");
const { default: routineReducer } = await import("../store/routineSlice");
const { default: MyCoach } = await import("./MyCoach");

const coach = { _id: "c1", username: "Coach Leo", bio: "Fuerza y movilidad", specialties: ["Fuerza", "Movilidad"] };

const routine = (id: string, couchId?: string): RoutineData => ({
  _id: id,
  userId: "u1",
  name: `Rutina ${id}`,
  couchId,
  days: [
    {
      _id: `${id}-d1`,
      dayName: "Lunes",
      musclesWorked: [],
      warmupOptions: [],
      explanation: "",
      exercises: [],
    },
  ],
  createdAt: "",
  updatedAt: "",
});

function Where() {
  return <p>{`Página ${useLocation().pathname}`}</p>;
}

type Setup = {
  overview: MyCoachOverview;
  role?: string;
  coachId?: string;
  routines?: RoutineData[];
  token?: string | null;
  /** Resumen que ya estaba en memoria de una visita anterior. */
  stale?: MyCoachOverview;
  /** Cuántas veces falla la carga del resumen antes de responder. */
  failLoads?: number;
};

function renderPage({ overview, role = "user", coachId, routines = [], token = "t", stale, failLoads = 0 }: Setup) {
  let failuresLeft = failLoads;
  apiClient.mockImplementation(async (url: string) => {
    if (url === "/api/coaches/my-coach") {
      if (failuresLeft > 0) {
        failuresLeft -= 1;
        throw Object.assign(new Error("Error del servidor"), { status: 500 });
      }
      return overview;
    }
    if (url === "/api/coaches/leave") return { action: "left", coachId: "c1", clientId: "u1" };
    if (url.endsWith("/seen")) return { routineId: url.split("/")[4] };
    return {};
  });
  const store = configureStore({ reducer: { user: userReducer, coach: coachReducer, routine: routineReducer } });
  store.dispatch({ type: "user/setUser", payload: { user: { _id: "u1", role, coachId }, token } });
  store.dispatch({ type: "routine/fetchRoutines/fulfilled", payload: routines });
  if (stale) store.dispatch({ type: "coach/fetchMyCoachOverview/fulfilled", payload: stale });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={["/my-coach"]}>
        <Routes>
          <Route path="/my-coach" element={<MyCoach />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </Provider>
  );
  return store;
}

const assigned: MyCoachOverview = { status: "assigned", coach, assignedRoutineCount: 1 };

describe("MyCoach", () => {
  beforeEach(() => {
    apiClient.mockReset();
    vi.spyOn(window, "confirm").mockReturnValue(true);
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("sin coach ofrece buscar uno o usar un código", async () => {
    renderPage({ overview: { status: "none" } });
    expect(await screen.findByText(/Aún no tienes coach/)).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Tengo un código" }));
    expect(screen.getByText("Página /join-coach")).toBeTruthy();
  });

  it("si no puede cargar el resumen lo dice y permite reintentar", async () => {
    renderPage({ overview: assigned, failLoads: 1 });
    expect((await screen.findByRole("alert")).textContent).toContain("Error del servidor");

    await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByText("Coach Leo")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByRole("button", { name: "Reintentar" })).toBeNull();
  });

  it("con solicitud pendiente permite cancelarla tras confirmar", async () => {
    renderPage({ overview: { status: "pending", pendingRequest: { _id: "r1", createdAt: "", coach } } });
    expect(await screen.findByText("Coach Leo")).toBeTruthy();

    vi.mocked(window.confirm).mockReturnValueOnce(false);
    await userEvent.click(screen.getByRole("button", { name: "Cancelar solicitud" }));
    expect(apiClient).not.toHaveBeenCalledWith("/api/coaches/leave", expect.anything());

    await userEvent.click(screen.getByRole("button", { name: "Cancelar solicitud" }));
    expect(window.confirm).toHaveBeenLastCalledWith("¿Cancelar tu solicitud pendiente?");
    await waitFor(() => expect(apiClient).toHaveBeenCalledWith("/api/coaches/leave", { method: "POST" }));
  });

  it("con coach muestra su perfil y solo las rutinas que asignó", async () => {
    renderPage({ overview: assigned, coachId: "c1", routines: [routine("propia"), routine("del-coach", "c1")] });
    expect(await screen.findByText("Coach Leo")).toBeTruthy();
    expect(screen.getByText("Fuerza · Movilidad")).toBeTruthy();
    expect(screen.getByText("Rutina del-coach")).toBeTruthy();
    expect(screen.queryByText("Rutina propia")).toBeNull();
  });

  it("lista las rutinas del coach aunque la sesión aún no tenga su coachId", async () => {
    // Ocurre si el coach acepta la solicitud durante la sesión: user.coachId solo se renueva al verificar.
    renderPage({ overview: assigned, routines: [routine("del-coach", "c1")] });
    expect(await screen.findByText("Rutina del-coach")).toBeTruthy();
    expect(screen.queryByText("Tu coach aún no te ha asignado una rutina.")).toBeNull();
  });

  it("al abrir renueva un resumen viejo: la solicitud aceptada muestra al coach", async () => {
    renderPage({
      stale: { status: "pending", pendingRequest: { _id: "r1", createdAt: "", coach } },
      overview: assigned,
    });
    expect(await screen.findByText("Coach Leo")).toBeTruthy();
    await waitFor(() => expect(screen.queryByText(/Solicitud pendiente/)).toBeNull());
    expect(apiClient).toHaveBeenCalledWith("/api/coaches/my-coach", { method: "GET" });
  });

  it("dejar al coach desvincula la sesión y las rutinas", async () => {
    const store = renderPage({ overview: assigned, coachId: "c1", routines: [routine("del-coach", "c1")] });
    await userEvent.click(await screen.findByRole("button", { name: "Dejar de trabajar con este coach" }));
    expect(window.confirm).toHaveBeenLastCalledWith(
      "¿Dejar de trabajar con Coach Leo? Tus rutinas se quedan contigo, pero ya no verás mensajes del coach."
    );
    await waitFor(() => expect(store.getState().user.user?.coachId).toBeUndefined());
    expect(store.getState().routine.routines[0].couchId).toBeUndefined();
  });

  it("muestra las rutinas nuevas del coach y las marca como vistas", async () => {
    renderPage({
      overview: {
        ...assigned,
        pendingAssignments: [
          { routineId: "r9", routineName: "Bloque 2", coachMessage: "Empieza el lunes", assignedAt: "" },
        ],
      },
      coachId: "c1",
    });
    expect(await screen.findByText(/Empieza el lunes/)).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Entendido" }));
    await waitFor(() =>
      expect(apiClient).toHaveBeenCalledWith(
        "/api/coaches/assignments/r9/seen",
        expect.objectContaining({ method: "POST" })
      )
    );
  });

  it("un coach va a su panel y sin sesión se pide login", async () => {
    renderPage({ overview: { status: "not_applicable" }, role: "coach" });
    expect(await screen.findByText("Página /coach")).toBeTruthy();
    cleanup();
    renderPage({ overview: { status: "none" }, token: null });
    expect(await screen.findByText("Página /login")).toBeTruthy();
  });
});
