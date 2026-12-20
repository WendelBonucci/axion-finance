import GoalsScreen from "@/features/objetivos/GoalsScreen";
export const metadata = { title: "Objetivos financeiros", robots: { index: false, follow: false }, alternates: { canonical: "/objetivos" } };
export default function Page() {
  return <GoalsScreen />;
}
