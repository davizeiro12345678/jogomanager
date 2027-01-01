import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

/** Where a season pass is cancelled, and what to do when that page does not open. */
const pt = {
  manage: "Gerenciar assinatura",
  hint: "Cancele ou troque o cartão na página segura da Stripe. Depois de cancelar, o passe vale até o fim do período pago.",
  open: "Abrir a página da assinatura",
  failed: "Não foi possível abrir a página da assinatura agora. Nada mudou no seu passe.",
  contact: "Pedir ajuda",
};

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    manage: "Manage subscription",
    hint: "Cancel or change your card on Stripe's secure page. After you cancel, the pass lasts until the end of the paid period.",
    open: "Open the subscription page",
    failed: "The subscription page could not be opened now. Nothing changed in your pass.",
    contact: "Ask for help",
  },
  es: {
    manage: "Gestionar suscripción",
    hint: "Cancela o cambia la tarjeta en la página segura de Stripe. Después de cancelar, el pase dura hasta el final del período pagado.",
    open: "Abrir la página de la suscripción",
    failed: "No se pudo abrir la página de la suscripción ahora. Nada cambió en tu pase.",
    contact: "Pedir ayuda",
  },
};

export const subscriptionMessages = (lang: Lang) => featureMessages(lang, messages);
