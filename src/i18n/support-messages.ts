import type { Lang } from "./locale-catalog";
import { featureMessages, type FeatureMessages } from "./feature-messages";

const pt = {
  gameplay: "Partida, carreira ou desempenho",
  account: "Conta e acesso",
  purchase: "Compra ou benefício",
  privacy: "Privacidade e dados",
  report: "Denúncia e segurança",
  invalid: "Escreva um título de 5 a 120 caracteres e um relato de 20 a 4.000 caracteres.",
  unavailable: "O atendimento por aqui não está disponível agora. Use o e-mail principal abaixo.",
  rateLimited: "Você já enviou muitos pedidos nesta hora. Espere um pouco para enviar outro.",
  verification: "Confirme o e-mail da sua conta para abrir um pedido de suporte.",
  error: "Não foi possível confirmar o pedido. Tente de novo: ele não será registrado duas vezes.",
  connectionError: "A conexão caiu. Tente de novo: o pedido não será registrado duas vezes.",
  checking: "Verificando sua conta…",
  signedOut: "Entre na sua conta para abrir um pedido. Se preferir, use os e-mails abaixo.",
  signIn: "Entrar e abrir um pedido",
  deliveredTitle: "Pedido enviado ao suporte",
  failedTitle: "Pedido registrado, mas ainda não entregue",
  queuedTitle: "Pedido registrado",
  protocol: "Protocolo:",
  queuedDetail:
    "Ele será enviado ao suporte automaticamente. Guarde este protocolo; não precisa mandar de novo.",
  failedDetail:
    "O pedido está guardado, mas o suporte ainda não o recebeu. Escreva para o e-mail principal abaixo e informe este protocolo.",
  deliveredDetail: "O prazo de resposta depende do assunto e do volume de pedidos.",
  another: "Abrir outro pedido",
  category: "Assunto do atendimento",
  subject: "Título",
  subjectPlaceholder: "Descreva o problema em uma frase",
  message: "O que aconteceu?",
  messagePlaceholder:
    "Informe a página, dispositivo, ação e resultado. Para carreira, inclua clube, temporada e rodada.",
  privacyNotice:
    "O relato e o e-mail confirmado da sua conta serão encaminhados ao suporte. Não inclua senhas, códigos, cartão ou documentos pessoais. Para compras, basta o número do pedido.",
  submitting: "Registrando pedido…",
  retry: "Tentar de novo",
  submit: "Enviar pedido de suporte",
};
export const SUPPORT_MESSAGES: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    gameplay: "Match, career or performance",
    account: "Account and access",
    purchase: "Purchase or benefit",
    privacy: "Privacy and data",
    report: "Reports and security",
    invalid: "Write a subject of 5 to 120 characters and a description of 20 to 4,000 characters.",
    unavailable: "Support through this form is not available right now. Use the main email below.",
    rateLimited: "You have sent many requests this hour. Wait a while before sending another.",
    verification: "Verify your account email to open a support request.",
    error: "The request could not be confirmed. Try again: it will not be recorded twice.",
    connectionError: "The connection dropped. Try again: the request will not be recorded twice.",
    checking: "Checking your account…",
    signedOut: "Sign in to open a request. If you prefer, use the emails below.",
    signIn: "Sign in and open a request",
    deliveredTitle: "Request sent to support",
    failedTitle: "Request recorded, but not delivered yet",
    queuedTitle: "Request recorded",
    protocol: "Tracking number:",
    queuedDetail:
      "It will be sent to support automatically. Keep this tracking number; you do not need to send it again.",
    failedDetail:
      "The request is saved, but support has not received it yet. Write to the main email below and include this tracking number.",
    deliveredDetail: "Response time depends on the topic and on how many requests there are.",
    another: "Open another request",
    category: "Support category",
    subject: "Subject",
    subjectPlaceholder: "Describe the issue in one sentence",
    message: "What happened?",
    messagePlaceholder:
      "Include the page, device, action and result. For a career, include the club, season and round.",
    privacyNotice:
      "Your report and verified account email will be forwarded to support. Do not include passwords, codes, card details or personal documents. For purchases, the order number is enough.",
    submitting: "Recording request…",
    retry: "Try again",
    submit: "Send support request",
  },
  es: {
    gameplay: "Partido, carrera o rendimiento",
    account: "Cuenta y acceso",
    purchase: "Compra o beneficio",
    privacy: "Privacidad y datos",
    report: "Denuncias y seguridad",
    invalid: "Escribe un título de 5 a 120 caracteres y un relato de 20 a 4.000 caracteres.",
    unavailable:
      "La atención por aquí no está disponible ahora. Usa el correo principal que aparece abajo.",
    rateLimited: "Ya enviaste muchas solicitudes en esta hora. Espera un poco para enviar otra.",
    verification: "Confirma el correo de tu cuenta para abrir una solicitud de soporte.",
    error: "No se pudo confirmar la solicitud. Inténtalo de nuevo: no se registrará dos veces.",
    connectionError:
      "Se cortó la conexión. Inténtalo de nuevo: la solicitud no se registrará dos veces.",
    checking: "Verificando tu cuenta…",
    signedOut:
      "Entra en tu cuenta para abrir una solicitud. Si lo prefieres, usa los correos de abajo.",
    signIn: "Entrar y abrir una solicitud",
    deliveredTitle: "Solicitud enviada al soporte",
    failedTitle: "Solicitud registrada, pero aún no entregada",
    queuedTitle: "Solicitud registrada",
    protocol: "Número de seguimiento:",
    queuedDetail:
      "Se enviará al soporte automáticamente. Guarda este número; no hace falta enviarla de nuevo.",
    failedDetail:
      "La solicitud está guardada, pero el soporte aún no la recibió. Escribe al correo principal de abajo e indica este número.",
    deliveredDetail: "El plazo de respuesta depende del asunto y del volumen de solicitudes.",
    another: "Abrir otra solicitud",
    category: "Categoría de atención",
    subject: "Título",
    subjectPlaceholder: "Describe el problema en una frase",
    message: "¿Qué ha ocurrido?",
    messagePlaceholder:
      "Indica la página, dispositivo, acción y resultado. Para una carrera, incluye club, temporada y jornada.",
    privacyNotice:
      "El relato y el correo verificado de tu cuenta se enviarán al soporte. No incluyas contraseñas, códigos, datos de tarjeta ni documentos personales. Para compras, basta con el número del pedido.",
    submitting: "Registrando solicitud…",
    retry: "Intentar de nuevo",
    submit: "Enviar solicitud de soporte",
  },
};
export const supportMessages = (lang: Lang) => featureMessages(lang, SUPPORT_MESSAGES);
