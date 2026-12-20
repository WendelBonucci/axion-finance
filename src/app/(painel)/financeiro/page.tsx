import Dashboard from "@/app/home/Dashboard";
export const metadata = { title: "Financeiro", robots: { index: false, follow: false }, alternates: { canonical: "/financeiro" } };
export default function Financeiro() {
  return <Dashboard finance />;
}
