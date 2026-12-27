// Página pública para buscadores: HTML estático (sin React) que Google lee sin ejecutar JavaScript.
import { describe, expect, it } from "vitest";
import page from "../public/rutina-principiantes-casa.html?raw";
import netlifyToml from "../netlify.toml?raw";
import robots from "../public/robots.txt?raw";
import sitemap from "../public/sitemap.xml?raw";

const ORIGIN = "https://myvoice-fit.netlify.app";
const PATH = "/rutina-principiantes-casa";

describe("página «Rutina para principiantes en casa»", () => {
  const doc = new DOMParser().parseFromString(page, "text/html");

  it("tiene título, descripción, canónica y un solo h1 en español", () => {
    expect(doc.documentElement.lang).toBe("es");
    expect(doc.title).toMatch(/Rutina para principiantes en casa/);
    const description = doc.querySelector('meta[name="description"]')?.getAttribute("content") ?? "";
    expect(description.length).toBeGreaterThan(70);
    expect(description.length).toBeLessThanOrEqual(160);
    expect(doc.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(`${ORIGIN}${PATH}`);
    expect(doc.querySelectorAll("h1")).toHaveLength(1);
  });

  it("muestra un plan de 3 días con ejercicios y lleva a crear el plan gratis", () => {
    expect(doc.querySelectorAll("section.day")).toHaveLength(3);
    expect(doc.querySelectorAll("section.day li").length).toBeGreaterThanOrEqual(12);
    const cta = [...doc.querySelectorAll("a")].filter((a) => a.getAttribute("href") === "/empezar");
    expect(cta.length).toBeGreaterThanOrEqual(1);
  });

  it("no usa scripts ejecutables (la CSP del sitio los bloquearía)", () => {
    const scripts = [...doc.querySelectorAll("script")];
    expect(scripts.every((s) => s.getAttribute("type") === "application/ld+json")).toBe(true);
    for (const s of scripts) expect(() => JSON.parse(s.textContent ?? "")).not.toThrow();
  });

  it("Netlify la sirve antes de mandar todo a la app", () => {
    const own = netlifyToml.indexOf(`from = "${PATH}"`);
    const spa = netlifyToml.indexOf('from = "/*"');
    expect(own).toBeGreaterThan(-1);
    expect(own).toBeLessThan(spa);
    expect(netlifyToml).toContain(`to = "${PATH}.html"`);
  });

  it("está en el sitemap, y robots.txt apunta al sitemap", () => {
    expect(sitemap).toContain(`<loc>${ORIGIN}${PATH}</loc>`);
    expect(sitemap).toContain(`<loc>${ORIGIN}/empezar</loc>`);
    expect(robots).toContain(`Sitemap: ${ORIGIN}/sitemap.xml`);
  });
});

describe("portada", () => {
  it("enlaza la página de principiantes para que los buscadores la encuentren", async () => {
    const { render, screen, cleanup } = await import("@testing-library/react");
    const { MemoryRouter } = await import("react-router-dom");
    const { createElement } = await import("react");
    const { default: Landing } = await import("./pages/Landing");
    render(createElement(MemoryRouter, null, createElement(Landing)));
    const link = screen.getByRole("link", { name: "Rutina para principiantes en casa" });
    expect(link.getAttribute("href")).toBe(PATH);
    cleanup();
  });
});
