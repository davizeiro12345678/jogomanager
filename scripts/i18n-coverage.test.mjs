import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import {
  answered,
  batchOf,
  coverageOf,
  groupOf,
  mergeBatch,
  problemsOf,
  readCatalogs,
  saidFor,
  textsOf,
} from "./i18n-coverage.mjs";

const FILES = {
  "src/i18n/finance-messages.ts": `
    import { featureMessages, type FeatureMessages } from "./feature-messages";
    const pt = { title: "Finanças", total: "{n} " + "no total", home: "Mandante" } as const;
    const messages: FeatureMessages<keyof typeof pt> = {
      pt,
      en: { title: "Finances", total: "{n} in total", home: "Home" },
      es: { title: "Finanzas", total: "{n} en total", home: "Local" },
    };
    export const financeMessages = (lang) => featureMessages(lang, messages);`,
  "src/i18n/offline-messages.ts": `
    export const offlineMessages = {
      pt: { notice: "Sem internet" }, en: { notice: "Offline" }, es: { notice: "Sin conexión" },
    } as const;`,
  "src/i18n/drill-messages.ts": `
    const DRILLS = { en: { a: ["Run", "Fast"] }, es: { a: ["Correr", "Rápido"] } };
    const NAMES = { pt: "A|B", en: "C|D", es: "E|F" };
    export const drill = (locale) => [DRILLS[locale], NAMES[locale]];`,
  "src/lib/steps.ts": `export const STEPS = { first: [{ name: "Jogar" }] };`,
  "src/i18n/pages/home.ts": `
    import { STEPS } from "@/lib/steps";
    const pt = { title: "Início", steps: STEPS.first };
    export const homeMessages = { id: "home", pt, load: {} };`,
  "src/i18n/pages/home.en.ts": `
    const en = { title: "Home", steps: [{ name: "Play" }] };
    export default en;`,
  "src/i18n/pages/home.es.ts": `
    const es = { title: "Inicio", steps: [{ name: "Jugar" }] };
    export default es;`,
  "src/i18n/guide-shell/pt.ts": `const words = { "shell.start": "Começar" }; export default words;`,
  "src/i18n/guide-shell/en.ts": `const words = { "shell.start": "Start" }; export default words;`,
  "src/i18n/guide-shell/es.ts": `const words = { "shell.start": "Empezar" }; export default words;`,
  "src/i18n/pages/guide-regras.ts": `
    import { definePage } from "../page-messages";
    import shell from "../guide-shell/pt";
    const words = { ...shell, "tempo.1": "Dois tempos" };
    export default definePage({ id: "guide-regras", pt: words, load: {} });`,
  "src/i18n/pages/guide-regras.en.ts": `
    import shell from "../guide-shell/en";
    const words: Words = { ...shell, "tempo.1": "Two halves" };
    export default words;`,
  "src/i18n/pages/guide-regras.es.ts": `
    import shell from "../guide-shell/es";
    const words: Words = { ...shell, "tempo.1": "Dos tiempos" };
    export default words;`,
  "src/pages/bar.tsx": `
    import { featureMessages } from "@/i18n/feature-messages";
    import { offlineMessages } from "@/i18n/offline-messages";
    export const Bar = ({ lang }) => <p>{featureMessages(lang, offlineMessages).notice}</p>;`,
};

async function project() {
  const root = await mkdtemp(path.join(os.tmpdir(), "i18n-coverage-"));
  for (const [file, text] of Object.entries(FILES)) {
    await mkdir(path.dirname(path.join(root, file)), { recursive: true });
    await writeFile(path.join(root, file), text);
  }
  return root;
}

test("reads the catalogs in three languages, wherever featureMessages is called", async () => {
  const root = await project();
  try {
    const { catalogs, outside } = readCatalogs(root);
    const entries = Object.fromEntries(catalogs.map((one) => [one.file, one.entries]));
    assert.deepEqual(entries["src/i18n/finance-messages.ts"][1], {
      key: "total",
      en: "{n} in total",
      pt: "{n} no total",
      es: "{n} en total",
    });
    assert.equal(entries["src/i18n/offline-messages.ts"][0].pt, "Sem internet");
    assert.deepEqual(
      entries["src/i18n/pages/home.ts"].map(({ key, en }) => [key, en]),
      [
        ["title", "Home"],
        ["steps.0.name", "Play"],
      ],
    );
    assert.deepEqual(
      catalogs.flatMap((one) => one.unread),
      [],
    );
    // Tables picked by "pt" | "en" | "es" never see the other languages.
    assert.deepEqual(outside.map((one) => one.name).sort(), ["DRILLS", "NAMES"]);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("reads a guide with the words of its frame, and says when it cannot", async () => {
  const root = await project();
  try {
    const guide = (from) =>
      readCatalogs(from).catalogs.find((one) => one.file === "src/i18n/pages/guide-regras.ts");
    assert.deepEqual(guide(root).entries, [
      { key: "shell.start", en: "Start", pt: "Começar", es: "Empezar" },
      { key: "tempo.1", en: "Two halves", pt: "Dois tempos", es: "Dos tiempos" },
    ]);
    assert.deepEqual(guide(root).unread, []);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
  const broken = await project();
  try {
    await rm(path.join(broken, "src/i18n/guide-shell/en.ts"));
    const { catalogs } = readCatalogs(broken);
    const guide = catalogs.find((one) => one.file === "src/i18n/pages/guide-regras.ts");
    assert.deepEqual(guide.unread, ["...shell"]);
  } finally {
    await rm(broken, { recursive: true, force: true });
  }
});

test("hands out what is missing by group and puts the answers back", async () => {
  const root = await project();
  try {
    const texts = textsOf(readCatalogs(root).catalogs);
    const empty = coverageOf(texts, {});
    assert.equal(empty.groups.financas.texts, 3);
    assert.equal(empty.done, 0);

    const batch = batchOf(texts, {}, "financas");
    assert.deepEqual(
      batch.map(({ pt, en, say }) => [pt, en, say]),
      [
        ["Finanças", "Finances", ""],
        ["{n} no total", "{n} in total", ""],
        ["Mandante", "Home", ""],
      ],
    );
    assert.throws(() => batchOf(texts, {}, "nada"), /Unknown group/);

    const filled = answered(batch, { 1: "Finances du club", 3: "Domicile" });
    assert.throws(() => answered(batch, { 4: "Rien" }), /no row 4/);
    const first = mergeBatch(texts, { Old: "Vieux" }, filled);
    // "Home" says two things and only one was answered.
    assert.deepEqual(first, {
      Finances: "Finances du club",
      Home: { Mandante: "Domicile" },
      Old: "Vieux",
    });
    assert.equal(saidFor(first, { en: "Home", pt: "Início" }), undefined);
    assert.deepEqual(coverageOf(texts, first).unused, ["Old"]);

    const second = mergeBatch(texts, first, [{ en: "Home", pt: "Início", say: "Accueil" }]);
    assert.deepEqual(second.Home, { Mandante: "Domicile", Início: "Accueil" });
    const alike = mergeBatch(texts, first, [{ en: "Home", pt: "Início", say: "Domicile" }]);
    assert.equal(alike.Home, "Domicile");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("finds what would break on the screen", () => {
  const en = "{n} points for {team}";
  assert.deepEqual(problemsOf("fr", en, "{team} : {n} points"), []);
  assert.match(problemsOf("fr", en, "{n} points")[0], /markers/);
  assert.match(problemsOf("fr", en, "{nombre} points pour {team}")[0], /markers/);
  assert.match(problemsOf("ar", "Save {n}", "حفظ {n")[0], /markers/);
  assert.match(problemsOf("ar", "Save {n}", "حفظ {n}}")[0], /markers/);
  assert.match(problemsOf("fr", "<a>Sign in</a>", "Se connecter")[0], /tags/);
  assert.match(problemsOf("fr", "Calm|Bold", "Calme, audacieux")[0], /parts/);
  assert.match(problemsOf("fr", "Game. ", "Jeu.")[0], /space/);
  assert.match(problemsOf("ja", "Play JogoManager", "ジョゴマネージャー")[0], /name/);
  assert.deepEqual(problemsOf("fr", en, " "), ["empty"]);
});

test("accepts only the plural forms the language has", () => {
  const forms = (text) => `{n, plural, ${text}}`;
  const polish = forms("one {# punkt} few {# punkty} many {# punktów} other {# punktu}");
  assert.deepEqual(problemsOf("pl", "{n} points", polish), []);
  assert.deepEqual(problemsOf("pl", forms("one {# point} other {# points}"), polish), []);
  assert.deepEqual(problemsOf("ja", forms("one {# point} other {# points}"), "{n}ポイント"), []);
  assert.match(problemsOf("ja", "{n} points", polish)[0], /plural of n: one few many/);
  assert.match(problemsOf("pl", "{n} points", forms("one {# punkt}"))[0], /without "other"/);
  assert.match(problemsOf("pl", "{n} points", forms("one # punkt other {#}"))[0], /not readable/);
});

test("reads the marks inside the forms, and keeps the choices the game makes", () => {
  const en =
    "{who, select, f {She} other {He}} has {n, plural, =0 {no goals} other {# for {team}}}";
  const fr =
    "{who, select, f {Elle} other {Il}} a {n, plural, =0 {0 but} one {# but pour {team}} other {# buts pour {team}}}";
  assert.deepEqual(problemsOf("fr", en, fr), []);
  assert.match(problemsOf("fr", en, fr.replaceAll("{team}", "Lyon"))[0], /markers/);
  assert.match(problemsOf("fr", en, fr.replace("f {Elle}", "feminin {Elle}"))[0], /select of who/);
});

test("sends each catalog to one group of screens", () => {
  assert.equal(groupOf("src/i18n/manager-creation-messages.ts"), "criacao");
  assert.equal(groupOf("src/i18n/multiplayer-lobby-messages.ts"), "modos");
  assert.equal(groupOf("src/i18n/pages/home.ts"), "inicio");
  assert.equal(groupOf("src/i18n/match-panel-messages.ts"), "partida");
  assert.equal(groupOf("src/i18n/squad-messages.ts"), "elenco");
  assert.equal(groupOf("src/i18n/wallet-messages.ts"), "resto");
});
