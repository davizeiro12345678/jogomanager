import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

/** Visual storefront messages. Payment amounts and authoritative checkout errors stay server-owned. */
const pt = {
  kindCoins: "Moedas",
  kindScout: "Olheiros",
  kindTraining: "Treino",
  kindCosmetic: "Cosmético",
  kindPass: "Passe de temporada",
  kindMedical: "Departamento médico",
  kindTactical: "Análise tática",
  checkingPayments: "Verificando a disponibilidade dos pagamentos…",
  paymentsUnavailable: "Não foi possível confirmar os pagamentos agora. Tente novamente.",
  checkoutOpenFailed: "Não foi possível abrir o pagamento. Tente de novo em instantes.",
  selectedProduct:
    "Seu pacote escolhido está destacado abaixo. Revise os detalhes antes de abrir o pagamento seguro.",
  retryPayments: "Verificar pagamentos",
  loadingProducts: "Carregando produtos",
  catalogUnavailable: "Não foi possível carregar o catálogo oficial. Nenhum preço foi exibido.",
  tryAgain: "Tentar novamente",
  noProducts: "Nenhum produto disponível no momento.",
  catalogNote:
    "Catálogo atual. O checkout seguro confirma o total e a disponibilidade antes do pagamento.",
  bestValue: "Destaque · melhor valor",
  subscriptionActive: "Assinatura ativa",
  buySafely: "Comprar com segurança",
  checkoutTitle: "Checkout seguro",
  close: "Fechar",
};
const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    kindCoins: "Coins",
    kindScout: "Scouting",
    kindTraining: "Training",
    kindCosmetic: "Cosmetics",
    kindPass: "Season pass",
    kindMedical: "Medical department",
    kindTactical: "Tactical analysis",
    checkingPayments: "Checking payment availability…",
    paymentsUnavailable: "Payments could not be verified right now. Try again.",
    checkoutOpenFailed: "Could not open checkout. Please try again shortly.",
    selectedProduct:
      "Your selected bundle is highlighted below. Check the details before secure checkout.",
    retryPayments: "Check payments",
    loadingProducts: "Loading products",
    catalogUnavailable: "The official catalog could not be loaded. No prices are shown.",
    tryAgain: "Try again",
    noProducts: "No products are available right now.",
    catalogNote:
      "Current catalog. Secure checkout confirms the total and availability before payment.",
    bestValue: "Featured · best value",
    subscriptionActive: "Active subscription",
    buySafely: "Buy securely",
    checkoutTitle: "Secure checkout",
    close: "Close",
  },
  es: {
    kindCoins: "Monedas",
    kindScout: "Ojeadores",
    kindTraining: "Entrenamiento",
    kindCosmetic: "Artículos visuales",
    kindPass: "Pase de temporada",
    kindMedical: "Departamento médico",
    kindTactical: "Análisis táctico",
    checkingPayments: "Comprobando la disponibilidad de los pagos…",
    paymentsUnavailable: "No se pueden verificar los pagos ahora. Inténtalo de nuevo.",
    checkoutOpenFailed: "No se pudo abrir el pago. Vuelve a intentarlo en unos instantes.",
    selectedProduct:
      "El paquete seleccionado está destacado abajo. Revisa los detalles antes del pago seguro.",
    retryPayments: "Comprobar pagos",
    loadingProducts: "Cargando productos",
    catalogUnavailable: "No se pudo cargar el catálogo oficial. No se muestran precios.",
    tryAgain: "Volver a intentar",
    noProducts: "No hay productos disponibles en este momento.",
    catalogNote:
      "Catálogo actual. El pago seguro confirma el total y la disponibilidad antes de pagar.",
    bestValue: "Destacado · mejor valor",
    subscriptionActive: "Suscripción activa",
    buySafely: "Comprar de forma segura",
    checkoutTitle: "Pago seguro",
    close: "Cerrar",
  },
};
export const storePanelMessages = (lang: Lang) => featureMessages(lang, messages);
