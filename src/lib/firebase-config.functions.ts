import { createServerFn } from "@tanstack/react-start";
import { selectFirebaseWebConfig } from "./firebase-web-config";

/**
 * Firebase Web configuration is intentionally public. Never return Firebase Admin
 * service-account credentials or server-side FCM access tokens from here.
 * The distinct FIREBASE_WEB_API_KEY avoids accidentally using an unrelated Google key.
 */
export const getFirebaseWebConfig = createServerFn({ method: "GET" }).handler(async () => {
  const { getServerEnv } = await import("./cloudflare-env.server");
  const { source, config } = selectFirebaseWebConfig({
    connector: {
      apiKey: getServerEnv("VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_WEB_API_KEY") ?? "",
      projectId: getServerEnv("VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_PROJECT_ID") ?? "",
      appId: getServerEnv("VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_APP_ID") ?? "",
      vapidPublicKey: getServerEnv("VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_VAPID_KEY") ?? "",
    },
    standalone: {
      apiKey: getServerEnv("FIREBASE_WEB_API_KEY") ?? "",
      projectId: getServerEnv("FIREBASE_PROJECT_ID") ?? "",
      appId: getServerEnv("FIREBASE_WEB_APP_ID") ?? "",
      vapidPublicKey: getServerEnv("FIREBASE_WEB_PUSH_VAPID_PUBLIC_KEY") ?? "",
    },
  });

  if (source === "connector") {
    return {
      ...config,
      authDomain: `${config.projectId}.firebaseapp.com`,
      storageBucket: "",
      measurementId: "",
    };
  }
  return {
    ...config,
    authDomain: (getServerEnv("FIREBASE_AUTH_DOMAIN") ?? "").trim(),
    storageBucket: (getServerEnv("FIREBASE_STORAGE_BUCKET") ?? "").trim(),
    measurementId: (getServerEnv("FIREBASE_MEASUREMENT_ID") ?? "").trim(),
  };
});
