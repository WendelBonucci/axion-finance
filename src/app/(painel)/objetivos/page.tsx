import Dashboard from "@/app/home/Dashboard";
export const metadata = { title: "Objetivos financeiros", robots: { index: false, follow: false }, alternates: { canonical: "/objetivos" } };
export default function Page() {
  return <Dashboard objetivos />;
}
