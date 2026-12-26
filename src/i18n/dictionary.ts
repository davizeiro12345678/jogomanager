import { addLanguage, featureMessageLanguage } from "./feature-messages";
import { RTL_LANGS, type Lang } from "./locale-identifiers";

/**
 * The words of one language, found by the English text. An English text that
 * says two things is told apart by its Portuguese:
 * `{ "Close": "Fermer", "Home": { "Início": "Accueil", "Mandante": "Domicile" } }`.
 *
 * A text with an amount may give one form per plural of the language, with `#`
 * in the place of the number:
 * `"{n, plural, one {# punkt} few {# punkty} other {# punktów}}"`.
 */
export type Dictionary = Readonly<Record<string, string | Readonly<Record<string, string>>>>;

const filled = (text: unknown) => typeof text === "string" && text.trim().length > 0;

export function isDictionary(value: unknown): value is Dictionary {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const said = Object.values(value);
  return (
    said.length > 0 &&
    said.every(
      (one: unknown) =>
        filled(one) ||
        (one !== null &&
          typeof one === "object" &&
          !Array.isArray(one) &&
          Object.values(one).length > 0 &&
          Object.values(one).every(filled)),
    )
  );
}

const FORM = "(?:[^{}]|\\{\\w+\\})*";
const PLURAL = new RegExp(`\\{(\\w+), plural ([\\w-]+),((?:[^{}]|\\{${FORM}\\})*)\\}`, "g");

/** Leaves the form that fits the amount: `=0`, then the plural rule of the language, then `other`. */
function chooseForms(message: string, values: Readonly<Record<string, string | number>>) {
  return message.replace(PLURAL, (slot, key: string, lang: string, forms: string) => {
    if (!(key in values)) return slot;
    const form = (name: string) => new RegExp(`(?:^|\\s)${name} \\{(${FORM})\\}`).exec(forms)?.[1];
    const amount = String(values[key]);
    const chosen = new Intl.PluralRules(lang).select(Number(amount));
    return (form(`=${amount}`) ?? form(chosen) ?? form("other") ?? "#").split("#").join(amount);
  });
}

const at = (value: unknown, key: string) => (value as Record<string, unknown> | undefined)?.[key];

/** From here on `lang` is shown with these words, and in English where one is missing. */
export function registerDictionary(lang: Lang, words: Dictionary) {
  const say = (shown: unknown, en: unknown, pt: unknown): unknown => {
    if (typeof en === "string") {
      const found = words[en];
      const said = typeof found === "object" ? found[String(pt)] : found;
      // The plural rules belong to the words: a sentence still in English follows the English one.
      return typeof said === "string"
        ? said.replaceAll(", plural,", `, plural ${lang},`)
        : String(shown ?? en).replaceAll(", plural,", `, plural ${featureMessageLanguage(lang)},`);
    }
    if (!en || typeof en !== "object") return shown;
    const rows = Object.entries(en).map(
      ([key, text]) => [key, say(at(shown, key), text, at(pt, key))] as const,
    );
    return Array.isArray(en) ? rows.map(([, text]) => text) : Object.fromEntries(rows);
  };
  // Screens ask for their words on every render: each catalog is translated once.
  const done = new WeakMap<object, object>();
  addLanguage(
    lang,
    {
      dir: RTL_LANGS.has(lang) ? "rtl" : "ltr",
      translate(shown, { en, pt }) {
        const before = done.get(en);
        if (before) return before;
        const translated = say(shown, en, pt) as object;
        done.set(en, translated);
        return translated;
      },
    },
    chooseForms,
  );
}
