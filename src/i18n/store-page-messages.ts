import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

const pt = {
  backToPanel: "Painel",
  title: "Loja",
  subtitle:
    "Moedas, olheiros, treinos e o passe de temporada. A loja é opcional: dá para jogar a carreira inteira sem comprar nada.",
  paymentsOff: "As compras estão desligadas nesta versão do jogo.",
  paymentsTest: "Versão de teste: nenhum pagamento é cobrado de verdade.",
};

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    backToPanel: "Dashboard",
    title: "Store",
    subtitle:
      "Coins, scouting, training and the season pass. The store is optional: you can play the whole career without buying anything.",
    paymentsOff: "Purchases are switched off in this version of the game.",
    paymentsTest: "Test version: no payment is really charged.",
  },
  es: {
    backToPanel: "Panel",
    title: "Tienda",
    subtitle:
      "Monedas, ojeadores, entrenamientos y el pase de temporada. La tienda es opcional: puedes jugar toda la carrera sin comprar nada.",
    paymentsOff: "Las compras están desactivadas en esta versión del juego.",
    paymentsTest: "Versión de prueba: no se cobra ningún pago de verdad.",
  },
};

export const storePageMessages = (lang: Lang) => featureMessages(lang, messages);
