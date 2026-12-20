import AgendaScreen from "@/features/agenda/AgendaScreen";

export const metadata = { title: "Agenda", robots: { index: false, follow: false }, alternates: { canonical: "/agenda" } };

export default function AgendaPage() {
  return <AgendaScreen />;
}
