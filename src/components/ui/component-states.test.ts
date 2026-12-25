import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { DataTable, ScreenTabs, SectionCard } from "@/components/game/screen-parts";
import { Alert } from "./alert";
import { Button } from "./button";
import { Field } from "./field";
import { HudBar } from "./hud";
import { Input } from "./input";
import { NativeSelect } from "./native-select";
import { Progress } from "./progress";

const html = renderToStaticMarkup;
const attr = (markup: string, name: string) =>
  new RegExp(`${name}="([^"]*)"`).exec(markup)?.[1] ?? null;

describe("Button", () => {
  it("keeps its label and the keyboard focus while the action runs", () => {
    const markup = html(h(Button, { loading: true }, "Salvar"));
    expect(markup).toContain("Salvar");
    expect(markup).toContain('aria-busy="true"');
    expect(markup).toContain('aria-disabled="true"');
    // `disabled` would throw the focus away in the middle of the action.
    expect(markup).not.toMatch(/\sdisabled=/);
  });

  it("does not run the action again, nor submit its form, while busy", () => {
    const onClick = vi.fn();
    const element = (
      Button as unknown as { render: (p: object, ref: null) => { props: { onClick: unknown } } }
    ).render({ loading: true, onClick, children: "Salvar" }, null);
    const preventDefault = vi.fn();
    (element.props.onClick as (event: object) => void)({ preventDefault });
    expect(onClick).not.toHaveBeenCalled();
    expect(preventDefault).toHaveBeenCalledOnce();
  });

  it("carries no state attribute at rest", () => {
    expect(html(h(Button, null, "Salvar"))).not.toMatch(/ aria-(busy|disabled)=/);
  });
});

describe("Progress", () => {
  it("announces the amount and scales the fill instead of resizing it", () => {
    const markup = html(h(Progress, { value: 3, max: 5, "aria-label": "Ampliações" }));
    expect(attr(markup, "role")).toBe("progressbar");
    expect(attr(markup, "aria-valuenow")).toBe("3");
    expect(attr(markup, "aria-valuemax")).toBe("5");
    expect(markup).toContain("--value:0.6");
    expect(markup).not.toMatch(/style="[^"]*width/);
  });

  it("announces no number while the amount is unknown", () => {
    const markup = html(h(Progress, { value: null, "aria-label": "Baixando" }));
    expect(markup).not.toContain("aria-valuenow");
    expect(attr(markup, "aria-busy")).toBe("true");
  });

  it.each([
    [-20, "--value:0"],
    [180, "--value:1"],
    [0, "--value:0"],
  ])("keeps %i inside the track", (value, style) => {
    expect(html(h(Progress, { value, "aria-label": "x" }))).toContain(`style="${style}"`);
  });

  it("names a labelled bar once and says its unit", () => {
    const markup = html(h(HudBar, { label: "Moral média", value: 71.6 }));
    const id = attr(markup, "aria-labelledby")!;
    expect(markup).toContain(`id="${id}"`);
    expect(attr(markup, "aria-valuetext")).toBe("72%");
  });
});

describe("Field", () => {
  it("ties the label, the error and the hint to the control inside", () => {
    const markup = html(
      h(
        Field,
        { label: "Nome", hint: "Até 24 letras.", error: "Escreva um nome.", children: null },
        h(Input, { type: "text" }),
      ),
    );
    const input = /<input[^>]*>/.exec(markup)![0];
    expect(attr(markup, "for")).toBe(attr(input, "id"));
    expect(attr(input, "aria-invalid")).toBe("true");
    const described = attr(input, "aria-describedby")!.split(" ");
    expect(described).toHaveLength(2);
    for (const id of described) expect(markup).toContain(`<p id="${id}"`);
    // The problem is read before the general hint.
    expect(described[0]).toMatch(/-error$/);
  });

  it("passes the disabled and waiting states down, and lets the control override", () => {
    const select = (props: object) =>
      /<select[^>]*>/.exec(
        html(
          h(
            Field,
            { label: "Setor", disabled: true, busy: true, children: null },
            h(NativeSelect, props),
          ),
        ),
      )![0];
    expect(select({})).toMatch(/disabled=""/);
    expect(attr(select({}), "aria-busy")).toBe("true");
    expect(select({ disabled: false })).not.toMatch(/disabled=""/);
  });

  it("leaves a control outside any field untouched", () => {
    expect(html(h(Input, { type: "text" }))).not.toMatch(/ (id|aria-[a-z]+)=/);
  });
});

describe("containers share one way to wait, be empty and fail", () => {
  const empty = { kind: "empty", title: "Nenhum jogo" } as const;
  const containers = {
    card: (state?: object) => h(SectionCard, { title: "Jogos", state } as never, "conteúdo"),
    table: (state?: object) => h(DataTable, { label: "Jogos", state } as never, h("tbody")),
    tabs: (state?: object) =>
      h(
        ScreenTabs,
        {
          label: "Jogos",
          value: "a",
          onValueChange: () => undefined,
          tabs: [{ value: "a", label: "A" }],
          state,
        } as never,
        "conteúdo",
      ),
  };
  for (const [name, render] of Object.entries(containers)) {
    it(`${name}: waiting is announced`, () => {
      const markup = html(render({ kind: "loading" }));
      expect(markup).toMatch(/role="status"[^>]*aria-busy="true"/);
      expect(markup).not.toContain("conteúdo");
    });
    it(`${name}: empty says what is missing and keeps the name of the container`, () => {
      const markup = html(render(empty));
      expect(markup).toContain("Nenhum jogo");
      expect(markup).toContain("Jogos");
    });
    it(`${name}: an error interrupts and offers another try`, () => {
      const markup = html(render({ kind: "error", onRetry: () => undefined }));
      expect(markup).toContain('role="alert"');
      expect(markup).toMatch(/<button/);
    });
  }

  it("a locked card says why and takes its content out of reach", () => {
    const markup = html(h(SectionCard, { title: "Copa", locked: "Abre na rodada 5." }, "conteúdo"));
    expect(markup).toContain("Abre na rodada 5.");
    expect(markup).toMatch(/<div inert=""[^>]*>conteúdo/);
  });
});

describe("Alert", () => {
  it("interrupts the screen reader only for an error", () => {
    expect(attr(html(h(Alert, { variant: "destructive" }, "x")), "role")).toBe("alert");
    for (const variant of ["default", "info", "success", "warning"] as const)
      expect(attr(html(h(Alert, { variant }, "x")), "role")).toBe("status");
  });
});
