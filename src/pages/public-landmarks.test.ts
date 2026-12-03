import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const publicPages = [
  { path: "/cadastro", file: "./cadastro.tsx", component: "CadastroPage" },
  { path: "/contato", file: "./contato.tsx", component: "ContatoPage" },
  { path: "/loja", file: "./loja.tsx", component: "LojaPage" },
  { path: "/produtos", file: "./produtos.tsx", component: "ProdutosPage" },
  { path: "/sobre", file: "./sobre.tsx", component: "SobrePage" },
  { path: "/termos", file: "./termos.tsx", component: "TermosPage" },
  { path: "/privacidade", file: "./privacidade.tsx", component: "PrivacidadePage" },
] as const;

describe("public page main landmarks", () => {
  for (const { path, file, component } of publicPages) {
    it(path + " renders content inside a single top-level main landmark", () => {
      const source = readFileSync(new URL(file, import.meta.url), "utf8");
      const start = source.indexOf("export function " + component + "() {");
      expect(start).toBeGreaterThanOrEqual(0);
      const end = source.indexOf("\n}\n", start);
      expect(end).toBeGreaterThan(start);
      const body = source.slice(start, end);
      const returnStart = body.indexOf("  return (\n");
      expect(returnStart).toBeGreaterThanOrEqual(0);
      const returned = body.slice(returnStart + "  return (\n".length).trim();

      expect(returned).toMatch(/^<main\b/);
      expect(returned).toMatch(/<\/main>\s*\);\s*$/);
      expect((returned.match(/<main\b/g) ?? []).length).toBe(1);
    });
  }
});

describe("profile empty state accessibility", () => {
  it("renders a main landmark when there is no saved career", () => {
    const source = readFileSync(new URL("./perfil.tsx", import.meta.url), "utf8");
    const start = source.indexOf("  if (!career)\n    return (");
    const end = source.indexOf("\n\n  const club =", start);
    expect(start).toBeGreaterThanOrEqual(0);
    expect(end).toBeGreaterThan(start);
    const emptyState = source.slice(start, end);
    expect(emptyState).toMatch(/return \(\s*<main\b/);
    expect(emptyState).toMatch(/<\/main>\s*\);\s*$/);
    expect((emptyState.match(/<main\b/g) ?? []).length).toBe(1);
  });
});

describe("quick match main landmark across mutually exclusive states", () => {
  it("uses exactly one main in setup and one main in started mode", () => {
    const source = readFileSync(
      new URL("../components/game/QuickMatchPage.tsx", import.meta.url),
      "utf8",
    );
    const start = source.indexOf("export function QuickMatchPage() {");
    const end = source.indexOf("\nfunction ", start);
    expect(start).toBeGreaterThanOrEqual(0);
    expect(end).toBeGreaterThan(start);
    const component = source.slice(start, end);
    const setup = component.match(/ {2}if \(started\) \{[\s\S]*? {2}\}\n\n {2}const leagueGroups/);
    expect(setup).not.toBeNull();
    const started = setup![0];
    const notStarted = component.slice(component.indexOf("  const leagueGroups"));
    expect((started.match(/<main\b/g) ?? []).length).toBe(1);
    expect((notStarted.match(/<main\b/g) ?? []).length).toBe(1);
    expect((started.match(/<\/main>/g) ?? []).length).toBe(1);
    expect((notStarted.match(/<\/main>/g) ?? []).length).toBe(1);
  });
});

describe("anonymous replay gallery", () => {
  it("uses a main landmark outside GameShell", () => {
    const source = readFileSync(new URL("./replays.tsx", import.meta.url), "utf8");
    expect(source).toMatch(
      /return career \? \(\s*<GameShell[^>]*>\{body\}<\/GameShell>\s*\) : \(\s*<main\b[\s\S]*?<\/main>\s*\);/,
    );
  });
});
