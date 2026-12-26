import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

const pt = {
  trust: "Como protegemos seus dados",
  trustConnection: "Conexão protegida em todas as páginas.",
  trustOptional: "Estatísticas e dados de desempenho só com a sua permissão.",
  trustData: "Você pode baixar ou apagar seus dados quando quiser.",
  trustPayment: "Os pagamentos são feitos pela Stripe.",

  title: "Suas escolhas",
  essential: "Dados essenciais",
  essentialHint:
    "Guardar a carreira, entrar na conta e fazer compras. O jogo precisa deles para funcionar.",
  always: "Sempre ligado",
  telemetry: "Dados de desempenho",
  telemetryHint:
    "Fluidez da imagem, tempo de carregamento, navegador, qualidade gráfica e códigos de erro. Sem nome, e-mail, texto digitado, conversa ou jogo salvo.",
  analytics: "Estatísticas de uso",
  analyticsHint:
    "Quais telas são usadas, de forma anônima, para melhorar o jogo. Sem perfis de publicidade.",
  saved: "Preferências salvas.",
  saveFailed:
    "Não foi possível salvar as preferências. A coleta opcional está desativada nesta página.",
  lastChoice: "Última escolha: {date}. Você pode mudar quando quiser.",
  noChoice: "Nada opcional está ligado até você escolher.",
  cookies: "Preferências de cookies",
  download: "Baixar meus dados",
  remove: "Apagar dados deste aparelho",
  removeAsk:
    "Apagar a carreira e as preferências guardadas neste aparelho? Não dá para desfazer. O que está na sua conta não muda.",
  removeYes: "Sim, apagar",
  cancel: "Cancelar",
  removed: "Dados deste aparelho apagados.",
  removeFailed: "Não deu para apagar tudo. Feche as outras abas do jogo e tente de novo.",

  push: "Avisos neste aparelho",
  pushOn: "Ativar avisos",
  pushOff: "Desativar avisos",
  pushUnavailable: "Os avisos não estão disponíveis aqui no momento.",
  pushSignIn: "Entre na sua conta para ativar os avisos.",
  pushOptional: "São opcionais. Você pode desativar quando quiser.",
  push_on: "Avisos ativados neste aparelho.",
  push_off: "Avisos desativados neste aparelho.",
  push_blocked:
    "Os avisos estão bloqueados. Libere a permissão nas configurações deste site no navegador e tente novamente.",
  push_newTab: "Abra o jogo em uma nova aba para ativar os avisos.",
  push_unsupported: "Este navegador não aceita avisos.",
  push_failed: "Não foi possível mudar os avisos. Confira sua conexão e tente novamente.",
} satisfies Record<string, string>;

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    trust: "How we protect your data",
    trustConnection: "Protected connection on every page.",
    trustOptional: "Statistics and performance data only with your permission.",
    trustData: "You can download or delete your data whenever you want.",
    trustPayment: "Payments are handled by Stripe.",

    title: "Your choices",
    essential: "Essential data",
    essentialHint: "Keeping the career, signing in and buying. The game needs them to work.",
    always: "Always on",
    telemetry: "Performance data",
    telemetryHint:
      "How smooth the image is, loading time, browser, graphics quality and error codes. No name, email, typed text, chat or saved game.",
    analytics: "Usage statistics",
    analyticsHint:
      "Which screens are used, anonymously, to improve the game. No advertising profiles.",
    saved: "Preferences saved.",
    saveFailed: "The preferences could not be saved. Optional collection is off on this page.",
    lastChoice: "Last choice: {date}. You can change it whenever you want.",
    noChoice: "Nothing optional is on until you choose.",
    cookies: "Cookie preferences",
    download: "Download my data",
    remove: "Delete data from this device",
    removeAsk:
      "Delete the career and preferences kept on this device? This cannot be undone. What is in your account does not change.",
    removeYes: "Yes, delete",
    cancel: "Cancel",
    removed: "Data on this device deleted.",
    removeFailed: "Not everything could be deleted. Close the game's other tabs and try again.",

    push: "Notifications on this device",
    pushOn: "Turn on notifications",
    pushOff: "Turn off notifications",
    pushUnavailable: "Notifications are not available here at the moment.",
    pushSignIn: "Sign in to your account to turn on notifications.",
    pushOptional: "They are optional. You can turn them off whenever you want.",
    push_on: "Notifications are on for this device.",
    push_off: "Notifications are off for this device.",
    push_blocked:
      "Notifications are blocked. Allow them in this site's settings in the browser and try again.",
    push_newTab: "Open the game in a new tab to turn on notifications.",
    push_unsupported: "This browser does not support notifications.",
    push_failed: "Notifications could not be changed. Check your connection and try again.",
  },
  es: {
    trust: "Cómo protegemos tus datos",
    trustConnection: "Conexión protegida en todas las páginas.",
    trustOptional: "Estadísticas y datos de rendimiento solo con tu permiso.",
    trustData: "Puedes descargar o borrar tus datos cuando quieras.",
    trustPayment: "Los pagos los procesa Stripe.",

    title: "Tus elecciones",
    essential: "Datos esenciales",
    essentialHint:
      "Guardar la carrera, entrar en la cuenta y comprar. El juego los necesita para funcionar.",
    always: "Siempre activo",
    telemetry: "Datos de rendimiento",
    telemetryHint:
      "Fluidez de la imagen, tiempo de carga, navegador, calidad gráfica y códigos de error. Sin nombre, correo, texto escrito, chat ni partida guardada.",
    analytics: "Estadísticas de uso",
    analyticsHint:
      "Qué pantallas se usan, de forma anónima, para mejorar el juego. Sin perfiles de publicidad.",
    saved: "Preferencias guardadas.",
    saveFailed:
      "No se pudieron guardar las preferencias. La recopilación opcional está desactivada en esta página.",
    lastChoice: "Última elección: {date}. Puedes cambiarla cuando quieras.",
    noChoice: "Nada opcional está activo hasta que elijas.",
    cookies: "Preferencias de cookies",
    download: "Descargar mis datos",
    remove: "Borrar los datos de este dispositivo",
    removeAsk:
      "¿Borrar la carrera y las preferencias guardadas en este dispositivo? No se puede deshacer. Lo que está en tu cuenta no cambia.",
    removeYes: "Sí, borrar",
    cancel: "Cancelar",
    removed: "Datos de este dispositivo borrados.",
    removeFailed:
      "No se pudo borrar todo. Cierra las otras pestañas del juego e inténtalo de nuevo.",

    push: "Avisos en este dispositivo",
    pushOn: "Activar avisos",
    pushOff: "Desactivar avisos",
    pushUnavailable: "Los avisos no están disponibles aquí en este momento.",
    pushSignIn: "Entra en tu cuenta para activar los avisos.",
    pushOptional: "Son opcionales. Puedes desactivarlos cuando quieras.",
    push_on: "Avisos activados en este dispositivo.",
    push_off: "Avisos desactivados en este dispositivo.",
    push_blocked:
      "Los avisos están bloqueados. Permítelos en los ajustes de este sitio en el navegador e inténtalo de nuevo.",
    push_newTab: "Abre el juego en una pestaña nueva para activar los avisos.",
    push_unsupported: "Este navegador no admite avisos.",
    push_failed: "No se pudieron cambiar los avisos. Revisa tu conexión e inténtalo de nuevo.",
  },
};

export type ConsentText = Readonly<Record<keyof typeof pt, string>>;
export const consentMessages = (lang: Lang): ConsentText => featureMessages(lang, messages);
