import { configureStore } from "@reduxjs/toolkit";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiClient = vi.fn();
vi.mock("../utils/apiClient", () => ({ apiClient: (...args: unknown[]) => apiClient(...args) }));

const { default: userReducer } = await import("../store/userSlice");
const { default: EditProfile } = await import("./EditProfile");

type Role = "user" | "coach";
const baseUser = (role: Role = "user", overrides: Record<string, unknown> = {}) => ({
  _id: "u1",
  username: "Ana",
  email: "ana@example.com",
  role,
  bio: "Corredora",
  goals: ["Fuerza", "Correr 10k"],
  notes: "Rodilla sensible",
  ...overrides,
});

function renderPage(user = baseUser()) {
  const store = configureStore({ reducer: { user: userReducer } });
  store.dispatch({ type: "user/setUser", payload: { user, token: "old-token" } });
  render(
    <Provider store={store}>
      <MemoryRouter>
        <EditProfile />
      </MemoryRouter>
    </Provider>
  );
  return store;
}

const LABELS: Record<string, string> = {
  username: "Nombre",
  email: "Correo",
  password: "Nueva Contraseña (opcional)",
  oldPassword: "Contraseña Anterior",
  bio: "Bio",
  goals: "Objetivos",
  notes: "Notas",
};
/** Busca cada campo por su etiqueta visible: así el test comprueba también que están asociadas. */
const field = (name: string) => screen.getByLabelText<HTMLInputElement | HTMLTextAreaElement>(LABELS[name]);
const setField = async (name: string, value: string) => {
  await userEvent.clear(field(name));
  if (value) await userEvent.type(field(name), value);
};
const save = () => userEvent.click(screen.getByRole("button", { name: /Guardar Cambios/ }));
const sentBody = () => JSON.parse(apiClient.mock.calls[0][1].body);

describe("EditProfile", () => {
  beforeEach(() => {
    apiClient.mockReset();
    // Como el backend (parseGoals): devuelve el usuario guardado; `goals` en texto se separa por comas.
    apiClient.mockImplementation(async (_url: string, init: { body: string }) => {
      const { goals, ...rest } = JSON.parse(init.body);
      return {
        ...baseUser(),
        ...rest,
        ...(goals !== undefined && {
          goals: (typeof goals === "string" ? goals.split(",") : (goals as string[]))
            .map((g) => g.trim())
            .filter(Boolean),
        }),
      };
    });
  });
  afterEach(cleanup);

  it("rellena el formulario con el perfil actual", () => {
    renderPage();
    expect(field("username").value).toBe("Ana");
    expect(field("email").value).toBe("ana@example.com");
    expect(field("bio").value).toBe("Corredora");
    expect(field("goals").value).toBe("Fuerza, Correr 10k");
    expect(field("notes").value).toBe("Rodilla sensible");
    expect(field("password").value).toBe("");
  });

  it("con coach, avisa que el coach también ve y edita objetivos y notas", () => {
    renderPage(baseUser("user", { coachId: "coach1" }));
    const notice = "Tu coach también ve y puede editar tus objetivos y notas.";
    for (const name of ["goals", "notes"]) {
      const id = field(name).getAttribute("aria-describedby");
      expect(id && document.getElementById(id)?.textContent).toBe(notice);
    }
    cleanup();
    renderPage();
    expect(screen.queryByText(notice)).toBeNull();
  });

  it("guarda el perfil sin enviar contraseñas si no se cambian", async () => {
    const store = renderPage();
    await setField("bio", "Corredora de fondo");
    await save();
    await waitFor(() => expect(apiClient).toHaveBeenCalledTimes(1));
    expect(apiClient.mock.calls[0][0]).toBe("/api/profile");
    expect(sentBody()).toEqual({
      username: "Ana",
      email: "ana@example.com",
      bio: "Corredora de fondo",
      goals: "Fuerza, Correr 10k",
      notes: "Rodilla sensible",
    });
    await waitFor(() => expect(store.getState().user.user?.goals).toEqual(["Fuerza", "Correr 10k"]));
    expect(field("goals").value).toBe("Fuerza, Correr 10k");
  });

  it("un coach solo envía nombre, correo y bio", async () => {
    renderPage(baseUser("coach"));
    expect(screen.queryByLabelText("Objetivos")).toBeNull();
    await save();
    await waitFor(() => expect(apiClient).toHaveBeenCalledTimes(1));
    expect(sentBody()).toEqual({ username: "Ana", email: "ana@example.com", bio: "Corredora" });
  });

  it("valida nombre, correo y objetivos antes de enviar", async () => {
    renderPage();
    await setField("username", "");
    await setField("email", "no-es-correo");
    await setField("goals", Array.from({ length: 11 }, (_, i) => `Meta ${i}`).join(", "));
    await save();
    // Los lectores de pantalla anuncian cada error.
    const alerts = screen.getAllByRole("alert").map((a) => a.textContent);
    expect(alerts).toContain("El nombre es obligatorio");
    expect(alerts).toContain("Ingresa un correo válido");
    expect(alerts).toContain("No puedes tener más de 10 objetivos");
    expect(apiClient).not.toHaveBeenCalled();
  });

  it("un error de las notas se muestra una sola vez, junto al campo", async () => {
    renderPage();
    await setField("notes", "x".repeat(501));
    await save();
    const alerts = screen.getAllByRole("alert").map((a) => a.textContent);
    expect(alerts.filter((t) => t === "Las notas no pueden exceder 500 caracteres")).toHaveLength(1);
    expect(apiClient).not.toHaveBeenCalled();
  });

  it("para cambiar la contraseña pide la anterior y exige al menos 8 caracteres", async () => {
    renderPage();
    await setField("password", "Nueva#2026");
    await save();
    expect(screen.getByText("La contraseña anterior es obligatoria")).toBeTruthy();

    await setField("password", "Ab1!xyz");
    await setField("oldPassword", "Actual#2025");
    await save();
    expect(screen.getByText("La contraseña debe tener al menos 8 caracteres")).toBeTruthy();
    expect(apiClient).not.toHaveBeenCalled();
  });

  it("acepta una contraseña nueva de 8 caracteres de cualquier tipo, con guiones, espacios o acentos", async () => {
    renderPage();
    await setField("password", "mi clave-ñ");
    await setField("oldPassword", "Actual#2025");
    await save();
    await waitFor(() => expect(apiClient).toHaveBeenCalledTimes(1));
    expect(sentBody()).toMatchObject({ password: "mi clave-ñ" });
  });

  it("al cambiar la contraseña envía ambas y guarda el token nuevo de esta sesión", async () => {
    apiClient.mockResolvedValueOnce({ ...baseUser(), token: "new-token" });
    const store = renderPage();
    await setField("password", "Nueva#2026");
    await setField("oldPassword", "Actual#2025");
    await save();
    await waitFor(() => expect(store.getState().user.token).toBe("new-token"));
    expect(sentBody()).toMatchObject({ password: "Nueva#2026", oldPassword: "Actual#2025" });
  });

  it("muestra el error del servidor", async () => {
    apiClient.mockRejectedValueOnce({ message: "Contraseña anterior incorrecta", status: 400 });
    renderPage();
    await setField("password", "Nueva#2026");
    await setField("oldPassword", "Actual#2025");
    await save();
    expect((await screen.findByRole("alert")).textContent).toMatch(/Contraseña anterior incorrecta/i);
  });

  // El perfil no puede rechazar datos que la cuenta ya tiene (nombres con tildes, contraseñas de antes de la regla).
  it("permite guardar con un nombre con tildes o ñ", async () => {
    renderPage(baseUser("user", { username: "José Peña" }));
    await setField("bio", "Hola");
    await save();
    await waitFor(() => expect(apiClient).toHaveBeenCalledTimes(1));
    expect(sentBody().username).toBe("José Peña");
  });

  it("permite cambiar la contraseña aunque la anterior no cumpla las reglas actuales", async () => {
    renderPage();
    await setField("password", "Nueva#2026");
    await setField("oldPassword", "hola1234");
    await save();
    await waitFor(() => expect(apiClient).toHaveBeenCalledTimes(1));
    expect(sentBody()).toMatchObject({ password: "Nueva#2026", oldPassword: "hola1234" });
  });
});
