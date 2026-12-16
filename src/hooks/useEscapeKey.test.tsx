import { cleanup, fireEvent, render } from "@testing-library/react";
import { useLayoutEffect } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { useEscapeKey } from "./useEscapeKey";

afterEach(() => {
  cleanup();
});

function Dialog({ value, calls }: { value: number; calls: number[] }) {
  useEscapeKey(() => calls.push(value));
  return null;
}

/** Pulsa Escape en la fase de layout, antes de que React ejecute los efectos pasivos del mismo render. */
function PressEscapeOnChange({ value }: { value: number }) {
  useLayoutEffect(() => {
    if (value > 1) fireEvent.keyDown(document, { key: "Escape" });
  }, [value]);
  return null;
}

describe("useEscapeKey", () => {
  it("usa el manejador del último render aunque Escape llegue antes de los efectos pasivos", () => {
    const calls: number[] = [];
    const { rerender } = render(
      <>
        <Dialog value={1} calls={calls} />
        <PressEscapeOnChange value={1} />
      </>
    );

    rerender(
      <>
        <Dialog value={2} calls={calls} />
        <PressEscapeOnChange value={2} />
      </>
    );

    expect(calls).toEqual([2]);
  });

  it("solo responde el último diálogo activo y deja de escuchar al desactivarse", () => {
    const calls: string[] = [];
    function Named({ name, active }: { name: string; active: boolean }) {
      useEscapeKey(() => calls.push(name), active);
      return null;
    }
    const { rerender } = render(
      <>
        <Named name="padre" active />
        <Named name="hijo" active />
      </>
    );
    fireEvent.keyDown(document, { key: "Escape" });
    rerender(
      <>
        <Named name="padre" active />
        <Named name="hijo" active={false} />
      </>
    );
    fireEvent.keyDown(document, { key: "Escape" });
    rerender(
      <>
        <Named name="padre" active={false} />
        <Named name="hijo" active={false} />
      </>
    );
    fireEvent.keyDown(document, { key: "Escape" });

    expect(calls).toEqual(["hijo", "padre"]);
  });
});
