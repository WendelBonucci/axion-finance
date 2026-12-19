import { getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const preview = Object.values(config).every((value) => !value);

export function firebaseClient() {
  if (typeof window === "undefined" || !Object.values(config).every((value) => value?.trim())) {
    throw new Error("Configuração do Firebase incompleta.");
  }
  const app = getApps().find((item) => item.name === "axion") ?? initializeApp(config, "axion");
  return { auth: getAuth(app), db: getFirestore(app) };
}
