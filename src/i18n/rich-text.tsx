import { Fragment, type ReactNode } from "react";

/**
 * Puts elements into a sentence, wherever each language needs them:
 * `richText("Read the <a>guides</a>", { a: (words) => <Link to="/guias">{words}</Link> })`.
 * A line break in the message is a line break on the page.
 */
export function richText(
  message: string,
  tags: Readonly<Record<string, (words: string) => ReactNode>> = {},
): ReactNode {
  const pieces: ReactNode[] = [];
  let from = 0;
  for (const found of message.matchAll(/<(\w+)>(.*?)<\/\1>|\n/g)) {
    const [whole, tag, words = ""] = found;
    if (found.index > from) pieces.push(message.slice(from, found.index));
    pieces.push(
      <Fragment key={found.index}>{tag ? (tags[tag]?.(words) ?? words) : <br />}</Fragment>,
    );
    from = found.index + whole.length;
  }
  if (from < message.length) pieces.push(message.slice(from));
  return pieces;
}
