export interface CatalogText {
  en: string;
  pt: string;
  es: string;
  groups: Set<string>;
  where: string[];
}
export interface Catalog {
  file: string;
  name: string;
  group: string;
  entries: { key: string; en: string; pt: string; es: string }[];
  unread: string[];
  screens: string[];
}
export type WordsFile = Record<string, string | Record<string, string>>;

export function readCatalogs(root?: string): {
  catalogs: Catalog[];
  outside: { file: string; name: string; texts: number }[];
};
export function textsOf(catalogs: Catalog[]): CatalogText[];
export function saidFor(
  dictionary: WordsFile,
  text: Pick<CatalogText, "en" | "pt">,
): string | undefined;
export function problemsOf(lang: string, en: string, said: string): string[];
export function checkDictionary(
  lang: string,
  dictionary: WordsFile,
): { lang: string; en: string; said: string; problem: string }[];
export function publishedLanguages(root?: string): string[];
export function readDictionary(lang: string, root?: string): WordsFile;
