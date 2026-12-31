/* Dedicated messaging scope: never replaces the existing offline worker. */
function safeNotificationUrl(raw) {
  try {
    const candidate = new URL(typeof raw === "string" ? raw : "/", self.location.origin);
    if (
      candidate.origin === self.location.origin &&
      candidate.pathname.startsWith("/") &&
      !candidate.pathname.startsWith("//") &&
      !candidate.pathname.includes("\\")
    ) {
      return new URL(candidate.pathname, self.location.origin).href;
    }
  } catch {
    // Malformed and external links return to the game's home.
  }
  return new URL("/", self.location.origin).href;
}

self.addEventListener("notificationclick", (event) => {
  event.stopImmediatePropagation();
  event.notification.close();
  const data = event.notification.data;
  const destination = safeNotificationUrl(data?.target ?? data?.FCM_MSG?.data?.path);
  event.waitUntil(self.clients.openWindow(destination));
});

importScripts("https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js");

const params = new URL(self.location.href).searchParams;
const firebaseConfig = {
  apiKey: params.get("apiKey") ?? "",
  projectId: params.get("projectId") ?? "",
  appId: params.get("appId") ?? "",
  messagingSenderId: params.get("messagingSenderId") ?? "",
};
const appSenderId = /^1:(\d+):web:[a-z0-9]+$/i.exec(firebaseConfig.appId)?.[1] ?? "";
const sameProjectIdentity =
  firebaseConfig.apiKey !== "" &&
  firebaseConfig.projectId !== "" &&
  firebaseConfig.appId !== "" &&
  firebaseConfig.messagingSenderId !== "" &&
  appSenderId === firebaseConfig.messagingSenderId;

if (sameProjectIdentity) {
  try {
    firebase.initializeApp(firebaseConfig);
    firebase.messaging().onBackgroundMessage((payload) => {
      // Firebase displays notification payloads itself. Only render data-only pushes here.
      if (payload.notification) return;
      const data = payload.data ?? {};
      return self.registration.showNotification(String(data.title ?? "jogomanager").slice(0, 90), {
        body: String(data.body ?? "Você tem uma atualização no jogo.").slice(0, 220),
        icon: "/icon-192.png",
        tag: String(data.eventId ?? "jogomanager").slice(0, 70),
        data: { target: data.path ?? data.url ?? "/" },
      });
    });
  } catch {
    // A malformed or incompatible registration must not claim a messaging scope.
  }
}
