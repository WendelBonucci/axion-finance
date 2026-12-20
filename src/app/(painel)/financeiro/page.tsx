import FinancialOverview from "@/features/financeiro/FinancialOverview";
export const metadata = { title: "Financeiro", robots: { index: false, follow: false }, alternates: { canonical: "/financeiro" } };
export default function Financeiro() {
  return <FinancialOverview finance />;
}
