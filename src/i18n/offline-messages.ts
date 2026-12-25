/** Texts of the save badge and of the notice shown when the connection drops. */
export const offlineMessages = {
  pt: {
    local: "Salvo neste aparelho",
    syncing: "Sincronizando…",
    synced: "Sincronizado",
    pending: "Aguardando para sincronizar",
    offline: "Sem internet, salvo no aparelho",
    notice:
      "Sem internet. Seu jogo continua salvo neste aparelho e sincroniza quando a rede voltar.",
  },
  en: {
    local: "Saved on this device",
    syncing: "Syncing…",
    synced: "Synced",
    pending: "Waiting to sync",
    offline: "Offline, saved on this device",
    notice: "You are offline. Your game stays saved on this device and syncs when you reconnect.",
  },
  es: {
    local: "Guardado en este dispositivo",
    syncing: "Sincronizando…",
    synced: "Sincronizado",
    pending: "Esperando para sincronizar",
    offline: "Sin conexión, guardado en el dispositivo",
    notice:
      "Sin conexión. Tu juego sigue guardado en este dispositivo y se sincroniza al volver la red.",
  },
} as const;
