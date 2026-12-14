import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const native = { isNative: false };
vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: () => native.isNative } }));

const { default: CoachInviteCard } = await import("./CoachInviteCard");

const profile = { coachCode: "ANA123", clientCount: 2, clientLimit: 5, atLimit: false };
const writeText = vi.fn<(text: string) => Promise<void>>();

beforeEach(() => {
  native.isNative = false;
  writeText.mockReset();
  writeText.mockResolvedValue(undefined);
});

afterEach(() => {
  cleanup();
});

// userEvent.setup() instala su propio portapapeles: se reemplaza después para observar lo copiado.
function setup() {
  const user = userEvent.setup();
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  render(<CoachInviteCard profile={profile} />);
  return user;
}

describe("CoachInviteCard", () => {
  it("copies a public link in the Android app, not one to the app's local server", async () => {
    native.isNative = true;
    const user = setup();
    await user.click(screen.getByRole("button", { name: "Copiar enlace" }));
    expect(writeText).toHaveBeenCalledWith("https://myvoice-fit.netlify.app/join-coach/ANA123");
  });

  it("copies a link to the current site on the web", async () => {
    const user = setup();
    await user.click(screen.getByRole("button", { name: "Copiar enlace" }));
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/join-coach/ANA123`);
  });

  it("says when the code was copied", async () => {
    const user = setup();
    await user.click(screen.getByRole("button", { name: "Copiar código" }));
    expect(writeText).toHaveBeenCalledWith("ANA123");
    expect(screen.getByRole("status").textContent).toBe("Código copiado");
  });

  it("says when copying failed and shows the link to copy by hand", async () => {
    writeText.mockRejectedValue(new Error("denied"));
    const user = setup();
    await user.click(screen.getByRole("button", { name: "Copiar enlace" }));
    expect(screen.getByRole("alert").textContent).toContain("No se pudo copiar");
    expect(screen.getByText(`${window.location.origin}/join-coach/ANA123`)).toBeTruthy();
  });
});
