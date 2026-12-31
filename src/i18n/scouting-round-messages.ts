import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

/** One trip a round, and what each name would add to the squad. */
const pt = {
  sendTitle: "Os olheiros ainda não saíram nesta rodada",
  sendText: "Eles trazem até {n} nomes de outros clubes e não custam nada.",
  sendWhy: "São 3 fixos, {l} do departamento e {p} do plano de gastos.",
  replaces: "Os nomes de agora dão lugar aos novos.",
  done: "Enviados nesta rodada. Novos nomes na próxima.",
  potential: "potencial",
  character: "Personalidade: {name}",
  grows: "Nível {n} hoje, pode subir {d}",
  grown: "Nível {n}, já no potencial máximo",
  above: "{n} a mais que {name}, seu titular mais fraco",
  below: "{n} a menos que {name}, seu titular mais fraco",
  even: "Mesmo nível de {name}, seu titular mais fraco",
  noRival: "Você não tem titular nessa posição",
  find: "Procurar {pos} de nível {n} ou mais",
  note: "Do maior potencial para o menor. A busca leva ao mercado, onde este jogador pode não estar.",
  coins: "Relatórios com moedas",
  coinsHint: "Promessas de até 23 anos ou a observação de um jogador",
};

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    sendTitle: "The scouts have not gone out this round",
    sendText: "They bring up to {n} names from other clubs and cost nothing.",
    sendWhy: "3 are fixed, {l} from the department and {p} from the spending plan.",
    replaces: "Today's names make way for the new ones.",
    done: "Sent this round. New names next round.",
    potential: "potential",
    character: "Personality: {name}",
    grows: "Level {n} today, can grow by {d}",
    grown: "Level {n}, already at full potential",
    above: "{n} higher than {name}, your weakest starter",
    below: "{n} lower than {name}, your weakest starter",
    even: "Same level as {name}, your weakest starter",
    noRival: "You have no starter in this position",
    find: "Search for {pos}, level {n} or more",
    note: "From the highest potential down. The search leads to the market, where this player may not be.",
    coins: "Reports with coins",
    coinsHint: "Prospects up to age 23 or a watch on one player",
  },
  es: {
    sendTitle: "Los ojeadores aún no salieron en esta jornada",
    sendText: "Traen hasta {n} nombres de otros clubes y no cuestan nada.",
    sendWhy: "Son 3 fijos, {l} del departamento y {p} del plan de gastos.",
    replaces: "Los nombres de ahora dejan su lugar a los nuevos.",
    done: "Enviados en esta jornada. Nuevos nombres en la próxima.",
    potential: "potencial",
    character: "Personalidad: {name}",
    grows: "Nivel {n} hoy, puede subir {d}",
    grown: "Nivel {n}, ya en su máximo potencial",
    above: "{n} más que {name}, tu titular más débil",
    below: "{n} menos que {name}, tu titular más débil",
    even: "Mismo nivel que {name}, tu titular más débil",
    noRival: "No tienes titular en esa posición",
    find: "Buscar {pos} de nivel {n} o más",
    note: "Del mayor potencial al menor. La búsqueda lleva al mercado, donde este jugador puede no estar.",
    coins: "Informes con monedas",
    coinsHint: "Promesas de hasta 23 años o la observación de un jugador",
  },
};

export const scoutingRoundMessages = (lang: Lang) => featureMessages(lang, messages);
