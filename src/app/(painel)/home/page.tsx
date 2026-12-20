import FinancialOverview from "@/features/financeiro/FinancialOverview";

export const metadata = { title: "Visão geral", robots: { index: false, follow: false }, alternates: { canonical: "/home" } };

export default function HomePage() {
  return <FinancialOverview />;
}
