import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

/**
 * What the payment pages say. `known` lists the sentences the server and the
 * payment service answer in Portuguese; the same place in each language is the
 * same sentence. A sentence that is not there becomes `generic`.
 */
const pt = {
  generic: "Não foi possível concluir agora. Tente de novo.",
  known: "",

  preparing: "Preparando o pagamento seguro",
  opening: "Abrindo a tela da Stripe",
  again: "Verificar de novo",
  retry: "Tentar de novo",
  store: "Voltar à loja",
  purchases: "Ver minhas compras",
  products: "Ver os pacotes",
  account: "Já tenho uma conta",

  confirming: "Confirmando o pagamento",
  confirmingHint: "Leva alguns segundos.",
  waiting: "Pagamento em confirmação",
  waitingHint: "Assim que o banco confirmar, a compra entra na sua conta.",
  guestWaitingHint:
    "Assim que o banco confirmar, volte aqui para pedir o link que entrega a compra.",
  delivered: "Compra entregue",
  deliveredHint: "Os itens já estão na sua conta.",
  balance: "Os itens já estão na sua conta. Moedas agora: {n}.",
  pass: "O passe de temporada está ativo na sua conta.",
  failed: "Não foi possível entregar",
  notConfirmed: "Não foi possível confirmar agora",
  incomplete: "O link da compra está incompleto.",
  reopen: "Abra de novo o link do e-mail para entrar e receber a compra.",

  signIn: "Entre para acompanhar a compra",
  signInHint: "Use a conta que abriu o pagamento.",
  signInGo: "Entrar na minha conta",

  paid: "Pagamento confirmado",
  paidHint:
    "Falta receber. Peça um link para o e-mail do pagamento: ele abre sua conta e entrega o item.",
  email: "E-mail usado no pagamento",
  needEmail: "Escreva o e-mail usado no pagamento.",
  send: "Enviar link",
  sendFailed: "Não foi possível enviar o link. Confira o e-mail e tente de novo.",
  sent: "Confira seu e-mail",
  sentHint: "O link abre esta compra e termina a entrega. Se não chegar, peça outro.",
  resend: "Enviar outro link",
  resendIn: "Enviar outro link em {n} s",
  other: "Usar outro e-mail",
  notFound: "Compra não encontrada",
  badLink: "Este link não vale mais.",
};

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    generic: "This could not be completed now. Try again.",
    known:
      "Guest purchase not found.|The payment was not completed. Go back to the store to try again.|This checkout has expired. Go back to the store to try again.|Confirm your email address before you receive the purchase.|Sign in with the same email used for the payment.|This purchase is already linked to another account.|The payment is still being confirmed.|The payment email does not match this purchase.|This purchase does not belong to this account.|Your session has expired. Sign in again to open the payment.|Payments are temporarily unavailable. Try again later.|The payment session has expired. Go back to the store to start again.|Secure payment took too long to answer. Try again.|Coupon not found.|This coupon is not valid now.|This coupon has reached its limit of uses.|You have already used this coupon.|Sign in to use coupons.|Confirm your email to redeem coupons.|Confirm two-step verification to redeem coupons.|This coupon is not meant for your account.|The amount paid does not match the recorded purchase. Contact support.|This payment does not match the guest purchase. Contact support.|The debut bundle can be bought only once per account.",

    preparing: "Preparing the secure payment",
    opening: "Opening the Stripe screen",
    again: "Check again",
    retry: "Try again",
    store: "Back to the store",
    purchases: "See my purchases",
    products: "See the bundles",
    account: "I already have an account",

    confirming: "Confirming the payment",
    confirmingHint: "It takes a few seconds.",
    waiting: "Payment being confirmed",
    waitingHint: "As soon as the bank confirms, the purchase goes to your account.",
    guestWaitingHint:
      "As soon as the bank confirms, come back here to ask for the link that delivers the purchase.",
    delivered: "Purchase delivered",
    deliveredHint: "The items are already in your account.",
    balance: "The items are already in your account. Coins now: {n}.",
    pass: "The season pass is active on your account.",
    failed: "Delivery was not possible",
    notConfirmed: "It could not be confirmed now",
    incomplete: "The purchase link is incomplete.",
    reopen: "Open the link in your email again to sign in and receive the purchase.",

    signIn: "Sign in to follow the purchase",
    signInHint: "Use the account that opened the payment.",
    signInGo: "Sign in to my account",

    paid: "Payment confirmed",
    paidHint:
      "One step left. Ask for a link to the payment email: it opens your account and delivers the item.",
    email: "Email used for the payment",
    needEmail: "Type the email used for the payment.",
    send: "Send link",
    sendFailed: "The link could not be sent. Check the email and try again.",
    sent: "Check your email",
    sentHint:
      "The link opens this purchase and finishes the delivery. If it does not arrive, ask for another.",
    resend: "Send another link",
    resendIn: "Send another link in {n} s",
    other: "Use another email",
    notFound: "Purchase not found",
    badLink: "This link is no longer valid.",
  },
  es: {
    generic: "No se pudo completar ahora. Inténtalo de nuevo.",
    known:
      "No encontramos esta compra de invitado.|El pago no se completó. Vuelve a la tienda para intentarlo de nuevo.|Este pago caducó. Vuelve a la tienda para intentarlo de nuevo.|Confirma tu correo antes de recibir la compra.|Entra con el mismo correo usado en el pago.|Esta compra ya está vinculada a otra cuenta.|El pago aún se está confirmando.|El correo del pago no coincide con esta compra.|Esta compra no es de esta cuenta.|Tu sesión caducó. Entra de nuevo para abrir el pago.|Los pagos no están disponibles temporalmente. Inténtalo más tarde.|La sesión de pago caducó. Vuelve a la tienda para empezar de nuevo.|El pago seguro tardó en responder. Inténtalo de nuevo.|Cupón no encontrado.|Este cupón no vale ahora.|Este cupón llegó a su límite de usos.|Ya usaste este cupón.|Entra en tu cuenta para usar cupones.|Confirma tu correo para canjear cupones.|Confirma la verificación en dos pasos para canjear cupones.|Este cupón no fue autorizado para tu cuenta.|El importe pagado no coincide con la compra registrada. Contacta con soporte.|Este pago no corresponde a la compra de invitado. Contacta con soporte.|El paquete de estreno solo se puede comprar una vez por cuenta.",

    preparing: "Preparando el pago seguro",
    opening: "Abriendo la pantalla de Stripe",
    again: "Comprobar de nuevo",
    retry: "Intentar de nuevo",
    store: "Volver a la tienda",
    purchases: "Ver mis compras",
    products: "Ver los paquetes",
    account: "Ya tengo una cuenta",

    confirming: "Confirmando el pago",
    confirmingHint: "Tarda unos segundos.",
    waiting: "Pago en confirmación",
    waitingHint: "En cuanto el banco confirme, la compra entra en tu cuenta.",
    guestWaitingHint:
      "En cuanto el banco confirme, vuelve aquí para pedir el enlace que entrega la compra.",
    delivered: "Compra entregada",
    deliveredHint: "Los artículos ya están en tu cuenta.",
    balance: "Los artículos ya están en tu cuenta. Monedas ahora: {n}.",
    pass: "El pase de temporada está activo en tu cuenta.",
    failed: "No se pudo entregar",
    notConfirmed: "No se pudo confirmar ahora",
    incomplete: "El enlace de la compra está incompleto.",
    reopen: "Abre de nuevo el enlace del correo para entrar y recibir la compra.",

    signIn: "Entra para seguir la compra",
    signInHint: "Usa la cuenta que abrió el pago.",
    signInGo: "Entrar en mi cuenta",

    paid: "Pago confirmado",
    paidHint:
      "Falta un paso. Pide un enlace al correo del pago: abre tu cuenta y entrega el artículo.",
    email: "Correo usado en el pago",
    needEmail: "Escribe el correo usado en el pago.",
    send: "Enviar enlace",
    sendFailed: "No se pudo enviar el enlace. Revisa el correo e inténtalo de nuevo.",
    sent: "Revisa tu correo",
    sentHint: "El enlace abre esta compra y termina la entrega. Si no llega, pide otro.",
    resend: "Enviar otro enlace",
    resendIn: "Enviar otro enlace en {n} s",
    other: "Usar otro correo",
    notFound: "Compra no encontrada",
    badLink: "Este enlace ya no vale.",
  },
};

export type PaymentMessages = Readonly<Record<keyof typeof pt, string>>;
export const paymentMessages = (lang: Lang) => featureMessages(lang, messages);

/** The Portuguese sentences, in the order of `known`. */
export const KNOWN_PAYMENT_ANSWERS = [
  "Não encontramos esta compra visitante.",
  "O pagamento não foi concluído. Volte à loja para tentar de novo.",
  "Este checkout expirou. Volte à loja para tentar de novo.",
  "Confirme seu endereço de e-mail antes de receber a compra.",
  "Entre com o mesmo e-mail usado no pagamento.",
  "Esta compra já está vinculada a outra conta.",
  "O pagamento ainda está sendo confirmado.",
  "O e-mail do pagamento não confere com esta compra.",
  "Esta compra não é desta conta.",
  "Sua sessão expirou. Entre novamente na sua conta para abrir o pagamento.",
  "Os pagamentos estão temporariamente indisponíveis. Tente novamente mais tarde.",
  "A sessão de pagamento expirou. Volte à loja para abrir uma nova tentativa.",
  "O pagamento seguro demorou para responder. Tente novamente.",
  "Cupom não encontrado.",
  "Este cupom não está valendo agora.",
  "Este cupom já atingiu o limite de usos.",
  "Você já usou este cupom.",
  "Entre na sua conta para usar cupons.",
  "Confirme seu e-mail para resgatar cupons.",
  "Confirme a autenticação em duas etapas para resgatar cupons.",
  "Este cupom não foi autorizado para sua conta.",
  "O valor do pagamento não confere com a compra registrada.",
  "A sessão não corresponde à compra visitante.",
  "O Pacote de estreia só pode ser comprado uma vez por conta.",
] as const;

/** An answer from the server, in the language of `words`. */
export function paymentAnswer(message: string, words: PaymentMessages): string {
  if (!words.known) return message || words.generic;
  const place = (KNOWN_PAYMENT_ANSWERS as readonly string[]).indexOf(message);
  return words.known.split("|")[place] ?? words.generic;
}
