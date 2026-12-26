import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

/** Another application asking for access to the player's account. */
const pt = {
  someApp: "um aplicativo",
  title: "Conectar {app} à sua conta",
  text: "Isso permite que {app} use o Manager 3D como você — ler e atualizar sua carreira de técnico enquanto você estiver conectado.",
  limits: "Isso não ignora as permissões e políticas de dados do jogo.",
  approve: "Aprovar",
  cancel: "Cancelar",
  failed: "Não foi possível concluir a autorização. Tente de novo.",
  badRedirect: "O servidor de autorização retornou um redirecionamento inválido.",
  noRedirect: "O servidor de autorização não retornou um redirecionamento.",
};

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    someApp: "an application",
    title: "Connect {app} to your account",
    text: "This lets {app} use Manager 3D as you — reading and updating your manager career while you are signed in.",
    limits: "It does not bypass the game's permissions and data policies.",
    approve: "Approve",
    cancel: "Cancel",
    failed: "The authorisation could not be completed. Try again.",
    badRedirect: "The authorisation server returned an invalid redirect.",
    noRedirect: "The authorisation server did not return a redirect.",
  },
  es: {
    someApp: "una aplicación",
    title: "Conectar {app} a tu cuenta",
    text: "Esto permite que {app} use Manager 3D en tu nombre: leer y actualizar tu carrera de entrenador mientras tengas la sesión iniciada.",
    limits: "No ignora los permisos ni las políticas de datos del juego.",
    approve: "Aprobar",
    cancel: "Cancelar",
    failed: "No se pudo completar la autorización. Inténtalo de nuevo.",
    badRedirect: "El servidor de autorización devolvió una redirección no válida.",
    noRedirect: "El servidor de autorización no devolvió una redirección.",
  },
};

export const appConsentMessages = (lang: Lang) => featureMessages(lang, messages);
