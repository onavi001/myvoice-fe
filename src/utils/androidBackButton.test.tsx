import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type BackHandler = (event: { canGoBack: boolean }) => void;
let backHandler: BackHandler | null = null;
const remove = vi.fn();
const exitApp = vi.fn();
let native = true;

vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: () => native } }));
vi.mock("@capacitor/app", () => ({
  App: {
    addListener: vi.fn(async (event: string, handler: BackHandler) => {
      if (event === "backButton") backHandler = handler;
      return { remove };
    }),
    exitApp: () => exitApp(),
  },
}));

const { registerAndroidBackButton } = await import("./androidBackButton");
const { useEscapeKey } = await import("../hooks/useEscapeKey");

function Dialog({ onClose }: { onClose: () => void }) {
  useEscapeKey(onClose);
  return null;
}

const pressBack = (canGoBack: boolean) => backHandler!({ canGoBack });

describe("botón atrás de Android", () => {
  beforeEach(() => {
    native = true;
    backHandler = null;
    exitApp.mockClear();
    remove.mockClear();
  });
  afterEach(cleanup);

  it("con un diálogo abierto lo cierra, como Escape, y no navega", async () => {
    const back = vi.spyOn(window.history, "back").mockImplementation(() => {});
    const unregister = registerAndroidBackButton();
    await vi.waitFor(() => expect(backHandler).not.toBeNull());
    const outer = vi.fn();
    const inner = vi.fn();
    render(
      <>
        <Dialog onClose={outer} />
        <Dialog onClose={inner} />
      </>
    );

    pressBack(true);

    expect(inner).toHaveBeenCalledTimes(1);
    expect(outer).not.toHaveBeenCalled();
    expect(back).not.toHaveBeenCalled();
    expect(exitApp).not.toHaveBeenCalled();
    unregister();
    back.mockRestore();
  });

  it("sin diálogos vuelve a la pantalla anterior, y en la primera sale de la app", async () => {
    const back = vi.spyOn(window.history, "back").mockImplementation(() => {});
    const unregister = registerAndroidBackButton();
    await vi.waitFor(() => expect(backHandler).not.toBeNull());

    pressBack(true);
    expect(back).toHaveBeenCalledTimes(1);
    expect(exitApp).not.toHaveBeenCalled();

    pressBack(false);
    expect(exitApp).toHaveBeenCalledTimes(1);
    expect(back).toHaveBeenCalledTimes(1);

    unregister();
    await vi.waitFor(() => expect(remove).toHaveBeenCalledTimes(1));
    back.mockRestore();
  });

  it("en la web no registra nada", () => {
    native = false;
    registerAndroidBackButton()();
    expect(backHandler).toBeNull();
  });
});
