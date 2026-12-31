import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

const pt = {
  title: "Chave de acesso",
  hint: "Cadastre a biometria, o bloqueio do seu aparelho ou uma chave de segurança para entrar sem senha.",
  loading: "Carregando opções de acesso",
  failed: "Não foi possível carregar as opções de acesso",
  retry: "Tentar de novo",
  register: "Cadastrar chave de acesso",
  waiting: "Aguarde a confirmação do aparelho…",
  done: "Chave de acesso cadastrada. Na próxima vez, escolha Entrar com chave de acesso.",
  unsupported: "Abra o jogo por HTTPS em um navegador com suporte a chaves de acesso.",
};

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    title: "Passkey",
    hint: "Register your fingerprint or face, your device's screen lock or a security key to sign in without a password.",
    loading: "Loading sign-in options",
    failed: "The sign-in options could not be loaded",
    retry: "Try again",
    register: "Register a passkey",
    waiting: "Waiting for your device…",
    done: "Passkey registered. Next time, choose Sign in with a passkey.",
    unsupported: "Open the game over HTTPS in a browser that supports passkeys.",
  },
  es: {
    title: "Clave de acceso",
    hint: "Registra tu huella o tu rostro, el bloqueo de tu dispositivo o una llave de seguridad para entrar sin contraseña.",
    loading: "Cargando opciones de acceso",
    failed: "No se pudieron cargar las opciones de acceso",
    retry: "Intentar de nuevo",
    register: "Registrar clave de acceso",
    waiting: "Espera la confirmación del dispositivo…",
    done: "Clave de acceso registrada. La próxima vez, elige Entrar con clave de acceso.",
    unsupported: "Abre el juego por HTTPS en un navegador compatible con claves de acceso.",
  },
};

export const passkeySettingsMessages = (lang: Lang) => featureMessages(lang, messages);
