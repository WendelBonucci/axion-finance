"use client";
import { useMemo, useSyncExternalStore } from "react";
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
export function Avatar({ value }: { value: Profile }) {
  return (
    <span aria-hidden="true" className="ax-portrait" style={value.photo ? { backgroundImage: `url("${value.photo}")` } : undefined}>
      {!value.photo && (value.avatar || "👤")}
    </span>
  );
}
export function Greeting() {
  const { profile } = useProfile();
  const { language } = useLanguage();
  if (!profile.displayName && !profile.photo && (!profile.avatar || profile.avatar === "👤")) return null;
  const hello = language === "en" ? "Hello" : language === "es" ? "Hola" : "Olá";
  return (
    <div className="ax-greeting">
      <Avatar value={profile} />
      {hello}
      {profile.displayName && `, ${profile.displayName}`}!
    </div>
  );
}
