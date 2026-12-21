import Preferences from "@/features/configuracoes/Preferences";

export const metadata = { title: "Configurações", robots: { index: false, follow: false }, alternates: { canonical: "/configuracoes" } };

export default function SettingsPage() {
  return <Preferences />;
}
