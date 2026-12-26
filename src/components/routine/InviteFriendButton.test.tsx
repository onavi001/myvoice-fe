// Invitar a alguien a empezar: entrenar acompañado ayuda a no dejarlo en las primeras semanas.
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const shareLink = vi.fn();
vi.mock("../../utils/shareLink", () => ({ shareLink: (...a: unknown[]) => shareLink(...a) }));

const { default: InviteFriendButton } = await import("./InviteFriendButton");

beforeEach(() => shareLink.mockReset());
afterEach(cleanup);

const button = () => screen.getByRole("button", { name: "Invitar a alguien a entrenar conmigo" });

describe("InviteFriendButton", () => {
  it("comparte el enlace para empezar gratis con un mensaje de invitación", async () => {
    shareLink.mockResolvedValue("shared");
    render(<InviteFriendButton />);
    await userEvent.click(button());
    const [url, title, text] = shareLink.mock.calls[0] as [string, string, string];
    expect(url).toBe(`${window.location.origin}/empezar`);
    expect(title).toBe("Entrena conmigo en My Voice");
    expect(text).toMatch(/¿Te unes\?/);
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("si solo pudo copiar el enlace, lo dice", async () => {
    shareLink.mockResolvedValue("copied");
    render(<InviteFriendButton />);
    await userEvent.click(button());
    expect((await screen.findByRole("status")).textContent).toMatch(/Enlace copiado/);
  });

  it("si falla, lo anuncia como error", async () => {
    shareLink.mockResolvedValue("failed");
    render(<InviteFriendButton />);
    await userEvent.click(button());
    expect((await screen.findByRole("alert")).textContent).toMatch(/No se pudo compartir/);
  });

  it("cancelar no muestra mensaje", async () => {
    shareLink.mockResolvedValue("cancelled");
    render(<InviteFriendButton />);
    await userEvent.click(button());
    await vi.waitFor(() => expect((button() as HTMLButtonElement).disabled).toBe(false));
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
