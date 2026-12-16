import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useWakeLock } from "./useWakeLock";

type Sentinel = { released: boolean; release: ReturnType<typeof vi.fn> };
let sentinels: Sentinel[] = [];
const request = vi.fn(async () => {
  const sentinel: Sentinel = {
    released: false,
    release: vi.fn(async () => {
      sentinel.released = true;
    }),
  };
  sentinels.push(sentinel);
  return sentinel;
});

function Screen({ active }: { active: boolean }) {
  useWakeLock(active);
  return null;
}

const setVisibility = (state: "visible" | "hidden") => {
  Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
};

describe("useWakeLock", () => {
  beforeEach(() => {
    sentinels = [];
    request.mockClear();
    Object.defineProperty(navigator, "wakeLock", { value: { request }, configurable: true });
    Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
  });
  afterEach(() => {
    cleanup();
    Reflect.deleteProperty(navigator, "wakeLock");
  });

  it("mantiene la pantalla encendida mientras está activo y la suelta al terminar", async () => {
    const { rerender, unmount } = render(<Screen active />);
    await vi.waitFor(() => expect(request).toHaveBeenCalledWith("screen"));

    rerender(<Screen active={false} />);
    await vi.waitFor(() => expect(sentinels[0].release).toHaveBeenCalledTimes(1));

    rerender(<Screen active />);
    await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(2));
    unmount();
    await vi.waitFor(() => expect(sentinels[1].release).toHaveBeenCalledTimes(1));
  });

  it("el sistema la suelta al salir de la app: la vuelve a pedir al volver", async () => {
    render(<Screen active />);
    await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(1));

    sentinels[0].released = true; // el navegador la libera al ocultarse la página
    await act(async () => setVisibility("hidden"));
    expect(request).toHaveBeenCalledTimes(1);
    await act(async () => setVisibility("visible"));
    await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(2));
  });

  it("inactivo no la pide", async () => {
    render(<Screen active={false} />);
    await act(async () => setVisibility("visible"));
    expect(request).not.toHaveBeenCalled();
  });

  it("sin soporte o si el sistema la rechaza, no rompe nada", async () => {
    request.mockRejectedValueOnce(new Error("NotAllowedError"));
    expect(() => render(<Screen active />)).not.toThrow();
    await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(1));
    cleanup();

    Reflect.deleteProperty(navigator, "wakeLock");
    expect(() => render(<Screen active />)).not.toThrow();
  });
});
