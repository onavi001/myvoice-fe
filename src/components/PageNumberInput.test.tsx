import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { default: ProgressPagination } = await import("./progress/ProgressPagination");

afterEach(() => {
  cleanup();
});

/** Como Progress.tsx: el padre guarda la página actual. */
function PaginationHarness({ onPage }: { onPage: (page: number) => void }) {
  const [page, setPage] = useState(2);
  return (
    <ProgressPagination
      totalPages={15}
      currentPage={page}
      itemsPerPage={10}
      onItemsPerPageChange={vi.fn()}
      onCurrentPageChange={(p) => {
        onPage(p);
        setPage(p);
      }}
    />
  );
}

describe("page number field", () => {
  it("can be cleared and retyped, and goes back to the current page when left empty", async () => {
    const user = userEvent.setup();
    const onPage = vi.fn();
    render(<PaginationHarness onPage={onPage} />);
    const input = screen.getByRole("spinbutton", { name: "Ir a la página" }) as HTMLInputElement;

    await user.clear(input);
    expect(input.value).toBe("");
    await user.type(input, "12");
    expect(input.value).toBe("12");
    expect(onPage).toHaveBeenLastCalledWith(12);

    await user.clear(input);
    await user.tab();
    expect(input.value).toBe("12");

    // Fuera de rango no cambia de página y al salir vuelve a la actual.
    await user.clear(input);
    await user.type(input, "0");
    expect(input.value).toBe("0");
    expect(onPage).toHaveBeenLastCalledWith(12);
    await user.tab();
    expect(input.value).toBe("12");
  });

  it("shows the new page when it changes with the arrows", async () => {
    const user = userEvent.setup();
    render(<PaginationHarness onPage={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Página siguiente" }));
    expect((screen.getByRole("spinbutton", { name: "Ir a la página" }) as HTMLInputElement).value).toBe("3");
  });
});
