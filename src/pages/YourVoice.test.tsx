import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FeedbackItem } from "../types/feedback";

const apiClient = vi.fn();
vi.mock("../utils/apiClient", () => ({ apiClient: (...args: unknown[]) => apiClient(...args) }));

const native = { isNative: false, platform: "android" };
vi.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: () => native.isNative, getPlatform: () => native.platform },
}));
vi.mock("@capacitor/app", () => ({ App: { getInfo: async () => ({ version: "1.4.0" }) } }));

const { default: YourVoice } = await import("./YourVoice");

type Init = { method?: string; body?: string };

const item = (over: Partial<FeedbackItem> = {}): FeedbackItem => ({
  id: "f1",
  category: "bug",
  message: "El timer se reinicia al bloquear el móvil",
  rating: 3,
  status: "new",
  createdAt: "2026-03-05T10:00:00.000Z",
  ...over,
});

const MESSAGE = "Me gustaría ver un resumen semanal";

function renderPage({ history = [] as FeedbackItem[], post }: { history?: FeedbackItem[]; post?: () => unknown } = {}) {
  apiClient.mockImplementation(async (url: string, init?: Init) => {
    if (url === "/api/feedback/mine") return history;
    if (url === "/api/feedback" && init?.method === "POST") return post ? post() : { id: "new", createdAt: "" };
    throw new Error(`inesperado: ${url}`);
  });
  render(
    <MemoryRouter initialEntries={["/inicio", "/tu-opinion"]} initialIndex={1}>
      <Routes>
        <Route path="/tu-opinion" element={<YourVoice />} />
        <Route path="/inicio" element={<p>Página anterior</p>} />
      </Routes>
    </MemoryRouter>
  );
}

const sent = () =>
  apiClient.mock.calls
    .filter(([url, init]) => url === "/api/feedback" && (init as Init | undefined)?.method === "POST")
    .map(([, init]) => JSON.parse((init as Init).body ?? "{}") as Record<string, unknown>);

const messageBox = () => screen.getByLabelText("Tu mensaje");
const send = () => userEvent.click(screen.getByRole("button", { name: /Enviar comentario/ }));

describe("YourVoice", () => {
  beforeEach(() => {
    apiClient.mockReset();
    native.isNative = false;
  });
  afterEach(cleanup);

  it("muestra los comentarios anteriores con categoría, fecha y valoración", async () => {
    renderPage({
      history: [
        item(),
        item({
          id: "f2",
          category: "idea",
          message: "Modo oscuro",
          rating: undefined,
          createdAt: "2026-04-20T10:00:00.000Z",
        }),
      ],
    });
    const list = within(await screen.findByRole("list"));
    expect(list.getByText("Problema")).toBeTruthy();
    expect(list.getByText("El timer se reinicia al bloquear el móvil")).toBeTruthy();
    expect(list.getByText("Valoración: 3/5")).toBeTruthy();
    expect(list.getByText(/5 mar 2026/)).toBeTruthy();
    expect(list.getByText("Modo oscuro")).toBeTruthy();
    expect(list.getAllByText(/Valoración/)).toHaveLength(1);
  });

  it("sin historial invita a escribir el primero", async () => {
    renderPage();
    expect(await screen.findByText(/Aún no has enviado comentarios/)).toBeTruthy();
  });

  it("si falla la carga del historial lo dice en vez de decir que no hay comentarios, y Reintentar lo carga", async () => {
    let fail = true;
    apiClient.mockImplementation(async (url: string) => {
      if (url === "/api/feedback/mine") {
        if (fail) throw Object.assign(new Error("Failed to fetch"), { status: undefined });
        return [item()];
      }
      throw new Error(`inesperado: ${url}`);
    });
    render(
      <MemoryRouter>
        <YourVoice />
      </MemoryRouter>
    );

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("No se pudieron cargar tus comentarios anteriores.");
    expect(screen.queryByText(/Aún no has enviado comentarios/)).toBeNull();
    expect(messageBox()).toBeTruthy();

    fail = false;
    await userEvent.click(within(alert).getByRole("button", { name: "Reintentar" }));

    expect(await screen.findByText("El timer se reinicia al bloquear el móvil")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("si al reintentar no hay comentarios, quita el aviso e invita a escribir el primero", async () => {
    let fail = true;
    apiClient.mockImplementation(async (url: string) => {
      if (url === "/api/feedback/mine") {
        if (fail) throw new Error("Failed to fetch");
        return [];
      }
      throw new Error(`inesperado: ${url}`);
    });
    render(
      <MemoryRouter>
        <YourVoice />
      </MemoryRouter>
    );

    const alert = await screen.findByRole("alert");
    fail = false;
    await userEvent.click(within(alert).getByRole("button", { name: "Reintentar" }));

    expect(await screen.findByText(/Aún no has enviado comentarios/)).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("pide al menos 10 caracteres sin contar espacios y no envía nada", async () => {
    renderPage();
    await userEvent.type(messageBox(), "   corto        ");
    await send();
    expect(screen.getByRole("alert").textContent).toMatch(/mínimo 10 caracteres/);
    expect(sent()).toHaveLength(0);
    await userEvent.type(messageBox(), "x");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("envía categoría, mensaje recortado, valoración y plataforma web, y recarga el historial", async () => {
    renderPage();
    await screen.findByText(/Aún no has enviado comentarios/);
    await userEvent.click(screen.getByRole("button", { name: "Problema" }));
    expect(screen.getByText("Algo que falla o se ve mal")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "4 de 5" }));
    await userEvent.type(messageBox(), `  ${MESSAGE}  `);
    await send();

    expect(await screen.findByText("¡Gracias por escribir!")).toBeTruthy();
    expect(sent()).toEqual([{ category: "bug", message: MESSAGE, rating: 4, platform: "web" }]);
    expect(apiClient.mock.calls.filter(([url]) => url === "/api/feedback/mine")).toHaveLength(2);

    await userEvent.click(screen.getByRole("button", { name: "Enviar otro comentario" }));
    expect((messageBox() as HTMLTextAreaElement).value).toBe("");
    expect(screen.getByRole("button", { name: "4 de 5" }).getAttribute("aria-pressed")).toBe("false");
  });

  it("tocar de nuevo la valoración la quita; los botones indican cuál está elegido", async () => {
    renderPage();
    const idea = screen.getByRole("button", { name: "Idea" });
    expect(idea.getAttribute("aria-pressed")).toBe("true");
    await userEvent.click(screen.getByRole("button", { name: "Ayuda" }));
    expect(idea.getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByRole("button", { name: "Ayuda" }).getAttribute("aria-pressed")).toBe("true");

    const two = screen.getByRole("button", { name: "2 de 5" });
    await userEvent.click(two);
    expect(two.getAttribute("aria-pressed")).toBe("true");
    await userEvent.click(two);
    expect(two.getAttribute("aria-pressed")).toBe("false");

    await userEvent.type(messageBox(), MESSAGE);
    await send();
    await screen.findByText("¡Gracias por escribir!");
    expect(sent()).toEqual([{ category: "help", message: MESSAGE, platform: "web" }]);
  });

  it("en la app nativa envía la plataforma y la versión", async () => {
    native.isNative = true;
    renderPage();
    await userEvent.type(messageBox(), MESSAGE);
    await send();
    await screen.findByText("¡Gracias por escribir!");
    expect(sent()).toEqual([{ category: "idea", message: MESSAGE, platform: "android", appVersion: "1.4.0" }]);
  });

  it("si el servidor rechaza, muestra su mensaje y conserva lo escrito", async () => {
    renderPage({
      post: () => {
        throw Object.assign(new Error("Espera un momento antes de enviar otro comentario."), { status: 429 });
      },
    });
    await userEvent.type(messageBox(), MESSAGE);
    await send();
    expect((await screen.findByRole("alert")).textContent).toBe("Espera un momento antes de enviar otro comentario.");
    expect((messageBox() as HTMLTextAreaElement).value).toBe(MESSAGE);
    expect(screen.getByRole("button", { name: /Enviar comentario/ })).toBeTruthy();
  });

  it("limita el mensaje a 2000 caracteres, también al pegar un texto más largo", async () => {
    renderPage();
    const box = messageBox() as HTMLTextAreaElement;
    fireEvent.change(box, { target: { value: "a".repeat(1990) } });
    expect(screen.getByText("1990/2000")).toBeTruthy();
    fireEvent.change(box, { target: { value: "b".repeat(2500) } });
    expect(box.value).toBe("b".repeat(2000));
    expect(screen.getByText("2000/2000")).toBeTruthy();
  });

  it("Volver regresa a la pantalla anterior", async () => {
    renderPage();
    await userEvent.click(screen.getByRole("button", { name: "Volver" }));
    await waitFor(() => expect(screen.getByText("Página anterior")).toBeTruthy());
  });
});
