import ExchangeScreen from "@/features/cambio/ExchangeScreen";
export const metadata = { title: "Câmbio", robots: { index: false, follow: false }, alternates: { canonical: "/cambio" } };
export default function Page() {
  return <ExchangeScreen />;
}
