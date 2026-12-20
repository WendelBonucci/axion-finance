import Dashboard from "@/app/home/Dashboard";
export const metadata = { title: "Relatórios", robots: { index: false, follow: false }, alternates: { canonical: "/relatorios" } };
export default function Page() {
  return <Dashboard relatorios />;
}
