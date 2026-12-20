import CardsScreen from "@/features/cartoes/CardsScreen";
export const metadata = { title: "Cartões de crédito", robots: { index: false, follow: false }, alternates: { canonical: "/cartoes" } };
export default function Page() {
  return <CardsScreen />;
}
