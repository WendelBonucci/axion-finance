import ReportsScreen from "@/features/relatorios/ReportsScreen";
export const metadata = { title: "Relatórios", robots: { index: false, follow: false }, alternates: { canonical: "/relatorios" } };
export default function Page() {
  return <ReportsScreen />;
}
