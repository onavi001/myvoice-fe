// Recuperar la contraseña: pedir el enlace (ForgotPassword) y elegir una nueva (ResetPassword).
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiClient = vi.fn();
vi.mock("../utils/apiClient", () => ({ apiClient: (...args: unknown[]) => apiClient(...args) }));

const { default: ForgotPassword } = await import("./ForgotPassword");
const { default: ResetPassword } = await import("./ResetPassword");

type Init = { method?: string; body?: string; auth?: boolean };

function Where() {
  return (
    <>
      <p>{`Página ${useLocation().pathname}`}</p>
      <Link to="/forgot-password">Olvidé mi contraseña</Link>
    </>
  );
}

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/auth/reset-password" element={<ResetPassword />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>
  );
}

/** Deja la promesa pendiente para ver el estado "enviando". */
function deferred() {
  let resolve: (v: unknown) => void = () => {};
  let reject: (e: unknown) => void = () => {};
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const user = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
const bodyOf = (call: unknown[]) => JSON.parse((call[1] as Init).body ?? "null") as unknown;

describe("recuperar contraseña", () => {
  beforeEach(() => {
    apiClient.mockReset();
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  describe("pedir el enlace", () => {
    it("el campo de correo se nombra con su etiqueta", () => {
      renderAt("/forgot-password");
      expect(screen.getByRole("textbox", { name: "Correo electrónico" })).toBeTruthy();
    });

    it("envía el correo sin sesión, avisa y vuelve al login a los 3 segundos", async () => {
      apiClient.mockResolvedValue(null);
      const u = user();
      renderAt("/forgot-password");
      await u.type(screen.getByRole("textbox", { name: "Correo electrónico" }), "ana@correo.com");
      await u.click(screen.getByRole("button", { name: "Enviar enlace de restablecimiento" }));

      expect((await screen.findByRole("status")).textContent).toBe(
        "Si el correo existe, recibirás un enlace para restablecer tu contraseña"
      );
      expect(apiClient).toHaveBeenCalledWith(
        "/api/auth/forgot-password",
        expect.objectContaining({ method: "POST", auth: false })
      );
      expect(bodyOf(apiClient.mock.calls[0])).toEqual({ email: "ana@correo.com" });
      act(() => vi.advanceTimersByTime(3000));
      expect(screen.getByText("Página /login")).toBeTruthy();
    });

    it("no permite enviar dos veces mientras espera ni después de enviar", async () => {
      const pending = deferred();
      apiClient.mockReturnValue(pending.promise);
      const u = user();
      renderAt("/forgot-password");
      await u.type(screen.getByRole("textbox", { name: "Correo electrónico" }), "ana@correo.com");
      await u.click(screen.getByRole("button", { name: "Enviar enlace de restablecimiento" }));
      expect(screen.getByRole("button", { name: "Enviando…" })).toHaveProperty("disabled", true);
      await u.click(screen.getByRole("button", { name: "Enviando…" }));

      await act(async () => pending.resolve(null));
      await screen.findByRole("status");
      expect(screen.getByRole("button", { name: "Enviar enlace de restablecimiento" })).toHaveProperty(
        "disabled",
        true
      );
      expect(apiClient).toHaveBeenCalledTimes(1);
    });

    it("sin correo avisa sin llamar al servidor; un error del servidor se muestra y se puede reintentar", async () => {
      apiClient.mockRejectedValueOnce(Object.assign(new Error("Error en forgot-password"), { status: 500 }));
      const u = user();
      renderAt("/forgot-password");
      await u.click(screen.getByRole("button", { name: "Enviar enlace de restablecimiento" }));
      expect(screen.getByRole("alert").textContent).toBe("Escribe tu correo electrónico");
      expect(apiClient).not.toHaveBeenCalled();

      await u.type(screen.getByRole("textbox", { name: "Correo electrónico" }), "ana@correo.com");
      await u.click(screen.getByRole("button", { name: "Enviar enlace de restablecimiento" }));
      expect((await screen.findByRole("alert")).textContent).toBe("Error en forgot-password");
      expect(screen.getByRole("button", { name: "Enviar enlace de restablecimiento" })).toHaveProperty(
        "disabled",
        false
      );
    });

    it("si el usuario se va antes de los 3 segundos, no lo devuelve al login", async () => {
      apiClient.mockResolvedValue(null);
      const u = user();
      render(
        <MemoryRouter initialEntries={["/forgot-password"]}>
          <Routes>
            <Route
              path="/forgot-password"
              element={
                <>
                  <ForgotPassword />
                  <Link to="/inicio">Ir al inicio</Link>
                </>
              }
            />
            <Route path="*" element={<Where />} />
          </Routes>
        </MemoryRouter>
      );
      await u.type(screen.getByRole("textbox", { name: "Correo electrónico" }), "ana@correo.com");
      await u.click(screen.getByRole("button", { name: "Enviar enlace de restablecimiento" }));
      await screen.findByRole("status");
      await u.click(screen.getByRole("link", { name: "Ir al inicio" }));
      act(() => vi.advanceTimersByTime(3000));
      expect(screen.getByText("Página /inicio")).toBeTruthy();
    });
  });

  describe("elegir la nueva contraseña", () => {
    const fill = async (u: ReturnType<typeof user>, password: string, confirm: string) => {
      await u.type(screen.getByLabelText("Nueva contraseña"), password);
      await u.type(screen.getByLabelText("Confirmar contraseña"), confirm);
      await u.click(screen.getByRole("button", { name: "Restablecer contraseña" }));
    };

    it("sin token en el enlace avisa y no deja enviar", () => {
      renderAt("/auth/reset-password");
      expect(screen.getByRole("alert").textContent).toMatch(/enlace no es válido/);
      expect(screen.getByRole("button", { name: "Restablecer contraseña" })).toHaveProperty("disabled", true);
    });

    it("exige al menos 8 caracteres de cualquier tipo antes de llamar al servidor", async () => {
      apiClient.mockResolvedValue(null);
      const u = user();
      renderAt("/auth/reset-password?token=abc");
      expect(screen.getByText("Mínimo 8 caracteres.")).toBeTruthy();
      await fill(u, "1234567", "1234567");
      expect(screen.getByRole("alert").textContent).toBe("La contraseña debe tener al menos 8 caracteres");
      expect(apiClient).not.toHaveBeenCalled();
    });

    it("si las contraseñas no coinciden no llama al servidor", async () => {
      const u = user();
      renderAt("/auth/reset-password?token=abc");
      await fill(u, "Nueva-123", "Nueva-124");
      expect(screen.getByRole("alert").textContent).toBe("Las contraseñas no coinciden");
      expect(apiClient).not.toHaveBeenCalled();
    });

    it("envía el token del enlace y la contraseña, avisa y vuelve al login", async () => {
      apiClient.mockResolvedValue(null);
      const u = user();
      renderAt("/auth/reset-password?token=abc.def");
      await fill(u, "Nueva-123", "Nueva-123");

      expect((await screen.findByRole("status")).textContent).toBe("Contraseña actualizada correctamente");
      expect(apiClient).toHaveBeenCalledWith(
        "/api/auth/reset-password",
        expect.objectContaining({ method: "POST", auth: false })
      );
      expect(bodyOf(apiClient.mock.calls[0])).toEqual({ token: "abc.def", password: "Nueva-123" });
      expect(screen.getByRole("button", { name: "Restablecer contraseña" })).toHaveProperty("disabled", true);
      act(() => vi.advanceTimersByTime(3000));
      expect(screen.getByText("Página /login")).toBeTruthy();
    });

    it("un enlace vencido muestra el mensaje del servidor y ofrece pedir otro", async () => {
      apiClient.mockRejectedValue(Object.assign(new Error("Token inválido o expirado"), { status: 400 }));
      const u = user();
      renderAt("/auth/reset-password?token=viejo");
      await fill(u, "Nueva-123", "Nueva-123");
      expect((await screen.findByRole("alert")).textContent).toBe("Token inválido o expirado");
      await u.click(screen.getByRole("link", { name: "Pedir un enlace nuevo" }));
      expect(screen.getByRole("heading", { name: "Olvidé mi contraseña" })).toBeTruthy();
    });
  });
});
