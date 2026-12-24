import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

const pt = {
  backToPanel: "Painel",
  title: "Loja",
  subtitle:
    "Moedas, olheiros, treinos, visuais e o passe de temporada. Todo pacote vem com bônus extras, e quanto maior o pacote, mais você ganha por real.",
  paymentsOff: "As compras estão desligadas nesta versão do jogo.",
  paymentsTest: "Versão de teste: nenhum pagamento é cobrado de verdade.",
};

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    backToPanel: "Dashboard",
    title: "Store",
    subtitle:
      "Coins, scouting, training, cosmetics and the season pass. Every bundle includes extras, and larger bundles give you more value for your money.",
    paymentsOff: "Purchases are switched off in this version of the game.",
    paymentsTest: "Test version: no payment is really charged.",
  },
  es: {
    backToPanel: "Panel",
    title: "Tienda",
    subtitle:
      "Monedas, ojeadores, entrenamientos, artículos visuales y el pase de temporada. Todos los paquetes incluyen extras; los más grandes ofrecen más por tu dinero.",
    paymentsOff: "Las compras están desactivadas en esta versión del juego.",
    paymentsTest: "Versión de prueba: no se cobra ningún pago de verdad.",
  },
};

export const storePageMessages = (lang: Lang) => featureMessages(lang, messages);
