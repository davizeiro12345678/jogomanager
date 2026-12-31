/** The words of a reading page: flat keys such as `tempo.1`, read in order by the helpers below. */
export type GuideWords<K extends string = string> = Readonly<Record<K, string>>;

/** The texts `of.1`, `of.2`… in order. With a part, `of.1.q`, `of.2.q`… */
export function numbered(words: GuideWords, of: string, part = ""): string[] {
  const texts: string[] = [];
  for (let n = 1; ; n++) {
    const text = words[`${of}.${n}${part && `.${part}`}`];
    if (text === undefined) return texts;
    texts.push(text);
  }
}

export interface GuideQuestion {
  q: string;
  a: string;
}

/** The questions `of.1.q` with the answers `of.1.a`. */
export function guideQuestions(words: GuideWords, of: string): GuideQuestion[] {
  const answers = numbered(words, of, "a");
  return numbered(words, of, "q").map((q, index) => ({ q, a: answers[index]! }));
}
