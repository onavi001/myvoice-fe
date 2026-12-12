import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import Input from "./Input";
import Textarea from "./Textarea";

const noop = () => {};

describe("nombre accesible de Input y Textarea", () => {
  afterEach(cleanup);

  it("con id, lo toman de su etiqueta", () => {
    render(
      <>
        <label htmlFor="nombre">Nombre de la rutina</label>
        <Input id="nombre" name="name" placeholder="Ej: Rutina de volumen" value="" onChange={noop} />
        <label htmlFor="bio">Bio</label>
        <Textarea id="bio" name="bio" placeholder="Cuéntanos de ti" value="" onChange={noop} />
      </>
    );
    expect(screen.getByRole("textbox", { name: "Nombre de la rutina" })).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Bio" })).toBeTruthy();
  });

  it("sin id, usan el placeholder o el name", () => {
    render(
      <>
        <Input name="email" placeholder="Correo electrónico" value="" onChange={noop} />
        <Textarea name="notes" value="" onChange={noop} />
      </>
    );
    expect(screen.getByRole("textbox", { name: "Correo electrónico" })).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "notes" })).toBeTruthy();
  });

  it("conserva el rol propio de cada tipo de campo", () => {
    render(
      <>
        <Input name="sets" type="number" value={3} onChange={noop} />
        <Input name="q" type="search" value="" onChange={noop} />
      </>
    );
    expect(screen.getByRole("spinbutton", { name: "sets" })).toBeTruthy();
    expect(screen.getByRole("searchbox", { name: "q" })).toBeTruthy();
  });
});
