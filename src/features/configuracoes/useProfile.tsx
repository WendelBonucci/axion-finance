"use client";
import { firebaseClient, preview } from "@/lib/firebase/client";
import { useState, useMemo, useSyncExternalStore } from "react";
import { useAssistant } from "@/features/assistente/Steve";
import { useLanguage } from "@/i18n/language";
import { useStore } from "@/providers/store";
import { type Profile, profileKey, schema } from "./profile";

function subscribe(refresh: () => void) {
  window.addEventListener(profileKey, refresh);
  window.addEventListener("storage", refresh);
  return () => {
    window.removeEventListener(profileKey, refresh);
    window.removeEventListener("storage", refresh);
  };
}
export function useProfile() {
  const store = useStore();
  const { profile: legacy } = useAssistant();
  const raw = useSyncExternalStore(
    subscribe,
    () => store.getItem(profileKey),
    () => null,
  );
  const profile = useMemo(() => {
    try {
      return schema.parse(raw ? JSON.parse(raw) : { ...legacy, avatar: "" });
    } catch {
      return schema.parse({});
    }
  }, [raw, legacy]);
  async function save(next: Profile) {
    const data = schema.parse(next);
    const ok = await store.setMany(new Map([[profileKey, JSON.stringify(data)]]));
    if (ok) window.dispatchEvent(new Event(profileKey));
    return ok;
  }
  return { profile, save };
}
function accountPhoto() {
  if (preview) return "";
  const user = firebaseClient().auth.currentUser;
  const url = user?.photoURL || user?.providerData.find(p => p.photoURL)?.photoURL;
  return url && /^https:\/\//i.test(url) ? url : "";
}
export function Avatar({ value }: { value: Profile }) {
  const [failed, setFailed] = useState("");
  const photo = value.photo || accountPhoto();
  return (
    <span aria-hidden="true" className="ax-portrait">
      {photo && failed !== photo ? (
        <img src={photo} alt="" referrerPolicy="no-referrer" onError={() => setFailed(photo)} />
      ) : value.displayName.trim().slice(0, 1).toUpperCase() || "👤"}
    </span>
  );
}
export function Greeting() {
  const { profile } = useProfile();
  const { language } = useLanguage();
  if (!profile.displayName && !profile.photo && !accountPhoto()) return null;
  const hello = language === "en" ? "Hello" : language === "es" ? "Hola" : "Olá";
  return (
    <div className="ax-greeting">
      <Avatar value={profile} />
      {hello}
      {profile.displayName && `, ${profile.displayName}`}!
    </div>
  );
}
