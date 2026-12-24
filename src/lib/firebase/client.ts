import { getApps, initializeApp } from "firebase/app";
import { type AppCheck, getToken, initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || "",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const preview = Object.values(config).every((value) => !value);

const siteKey = process.env.NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY?.trim();
let check: AppCheck | undefined;

export function firebaseClient() {
  if (typeof window === "undefined" || !Object.entries(config).every(([key, value]) => key === "measurementId" || value?.trim())) {
    throw new Error("Configuração do Firebase incompleta.");
  }
  const app = getApps().find((item) => item.name === "axion") ?? initializeApp(config, "axion");
  if (siteKey && !check) {
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
    const debug = process.env.NODE_ENV === "development" && local && process.env.NEXT_PUBLIC_APP_CHECK_DEBUG === "true";
    if (!local || debug) {
      if (debug) Object.assign(self, { FIREBASE_APPCHECK_DEBUG_TOKEN: true });
      try {
        check = initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(siteKey), isTokenAutoRefreshEnabled: true });
      } catch {
        console.warn("App Check indisponível. Confira a configuração do Firebase.");
      }
    }
  }
  return { auth: getAuth(app), db: getFirestore(app) };
}

export async function apiFetch(path: "/api/admin" | "/api/support" | "/api/chat" | "/api/reminders" | "/api/cambio", init: RequestInit) {
  const headers = new Headers(init.headers);
  if (siteKey && !preview) {
    firebaseClient();
    if (check) {
      try {
        const result = await getToken(check);
        headers.set("X-Firebase-AppCheck", result.token);
      } catch {
        console.warn("Token do App Check indisponível.");
      }
    }
  }
  return fetch(path, { ...init, headers });
}
