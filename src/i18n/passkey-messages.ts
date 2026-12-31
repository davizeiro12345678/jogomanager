import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

/** Why a passkey was not accepted. Kept apart: sign-in and the profile both show it. */
const pt = {
  err_passkeyCancelled:
    "O pedido da chave de acesso foi cancelado ou expirou. Tente novamente ou use outra forma de entrar.",
  err_passkeyCaptcha:
    "A verificação de segurança não foi aceita. Tente novamente ou entre com uma conta vinculada, como a do Google.",
  err_passkeyOff: "As chaves de acesso estão indisponíveis no momento. Use outra forma de entrar.",
  err_passkeySite: "Esta chave só funciona no endereço do jogo onde foi cadastrada.",
  err_passkey:
    "Não foi possível usar a chave de acesso. Tente novamente ou entre com e-mail ou uma conta vinculada.",
} satisfies Record<string, string>;

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    err_passkeyCancelled:
      "The passkey request was cancelled or expired. Try again or sign in another way.",
    err_passkeyCaptcha:
      "The security check was not accepted. Try again or sign in with a linked account, such as Google.",
    err_passkeyOff: "Passkeys are unavailable at the moment. Sign in another way.",
    err_passkeySite: "This passkey only works on the game address where it was registered.",
    err_passkey:
      "The passkey could not be used. Try again or sign in with email or a linked account.",
  },
  es: {
    err_passkeyCancelled:
      "La solicitud de la clave de acceso se canceló o caducó. Inténtalo de nuevo o entra de otra forma.",
    err_passkeyCaptcha:
      "La verificación de seguridad no se aceptó. Inténtalo de nuevo o entra con una cuenta vinculada, como la de Google.",
    err_passkeyOff:
      "Las claves de acceso no están disponibles en este momento. Entra de otra forma.",
    err_passkeySite: "Esta clave solo funciona en la dirección del juego donde se registró.",
    err_passkey:
      "No se pudo usar la clave de acceso. Inténtalo de nuevo o entra con correo o una cuenta vinculada.",
  },
};

export type PasskeyText = Readonly<Record<keyof typeof pt, string>>;
export const passkeyMessages = (lang: Lang): PasskeyText => featureMessages(lang, messages);
