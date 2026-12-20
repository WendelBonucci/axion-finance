import Dashboard from "@/app/home/Dashboard";
export const metadata = { title: "Cartões de crédito", robots: { index: false, follow: false }, alternates: { canonical: "/cartoes" } };
export default function Page() {
  return <Dashboard cards />;
}
