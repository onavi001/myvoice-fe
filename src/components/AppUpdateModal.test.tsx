import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../utils/apiClient", () => ({ apiClient: vi.fn(), setUnauthorizedHandler: () => {} }));
const { default: AppUpdateModal } = await import("./AppUpdateModal");

afterEach(cleanup);

const props = { visible: true, currentVersion: "1.0.0", latestVersion: "1.1.0", storeUrl: "" };

describe("AppUpdateModal", () => {
  it("una actualización opcional se cierra con Escape", () => {
    const onDismiss = vi.fn();
    render(<AppUpdateModal {...props} forceUpdate={false} onDismiss={onDismiss} />);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("una actualización obligatoria no se cierra con Escape", () => {
    const onDismiss = vi.fn();
    render(<AppUpdateModal {...props} forceUpdate onDismiss={onDismiss} />);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it("oculto no escucha Escape", () => {
    const onDismiss = vi.fn();
    render(<AppUpdateModal {...props} visible={false} forceUpdate={false} onDismiss={onDismiss} />);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onDismiss).not.toHaveBeenCalled();
  });
});
