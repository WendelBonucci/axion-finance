import Dashboard from "@/app/home/Dashboard";
export const metadata = { title: "Contas a pagar e receber", robots: { index: false, follow: false }, alternates: { canonical: "/contas" } };
export default function Page() {
  return <Dashboard bills />;
}
