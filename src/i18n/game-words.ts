type Locale = "pt" | "en" | "es";

/**
 * Words the game itself keeps in Portuguese (they are saved with the career):
 * the same place in each list is the same word. `game-words.test.ts` compares
 * them with the game.
 */
const WORDS: Readonly<Record<Locale, string>> = {
  pt: "líder|profissional|ambicioso|temperamental|caseiro|determinado|destro|canhoto|ambidestro|Cobra faltas|Corta para dentro|Chega na área|Passe em profundidade|Marca por antecipação|Segura a bola|Explode no contra-ataque|Bom no mano a mano|Cabeceador|Líder de vestiário|Motor do meio-campo|Finalizador frio|Técnico|Defensivo|Físico|Mental|Goleiro|Com os pés|provocador|diplomático|pragmático|protetor|disciplinador|equilibrado|ofensiva|defensiva|equilibrada|frio com a imprensa|próximo da imprensa|excelente com jovens|prioriza experiência|desenvolve com cautela|excelente|boa|instável|desgastada",
  en: "leader|professional|ambitious|hot-headed|loyal to the club|determined|right|left|both|Takes free kicks|Cuts inside|Arrives in the box|Through balls|Reads the play|Holds the ball|Bursts on the break|Good one-on-one|Strong header|Dressing-room leader|Midfield engine|Cold finisher|Technical|Defensive|Physical|Mental|Goalkeeping|On the ball|outspoken|diplomatic|pragmatic|protective|strict|balanced|attacking|defensive|balanced|cold with the press|close to the press|excellent with young players|prefers experience|brings youth on carefully|excellent|good|shaky|worn out",
  es: "líder|profesional|ambicioso|temperamental|apegado al club|decidido|diestro|zurdo|ambidiestro|Lanza faltas|Recorta hacia dentro|Llega al área|Pase en profundidad|Marca por anticipación|Aguanta el balón|Explota al contraataque|Bueno en el uno contra uno|Cabeceador|Líder de vestuario|Motor del medio|Definidor frío|Técnico|Defensivo|Físico|Mental|Portero|Con los pies|provocador|diplomático|pragmático|protector|estricto|equilibrado|ofensiva|defensiva|equilibrada|frío con la prensa|cercano a la prensa|excelente con jóvenes|prefiere experiencia|desarrolla con cautela|excelente|buena|inestable|desgastada",
};
const list = (locale: Locale) => WORDS[locale].split("|");

/** A word this list does not know is shown as it was saved. */
export function gameWord(word: string, locale: Locale): string {
  return (locale === "pt" ? undefined : list(locale)[list("pt").indexOf(word)]) ?? word;
}
