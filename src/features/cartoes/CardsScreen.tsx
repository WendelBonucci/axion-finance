"use client";
import { useLedger } from "@/features/financeiro/useLedger";
import Cards from "./Cards";
export default function CardsScreen() {
  const { error, all, catalog, write, format, locked } = useLedger();
  if (locked) return <output>{error}</output>;
  return (
    <>
      {error && <p role="alert">{error}</p>}
      <Cards all={all} catalog={catalog} write={write} format={format} />
    </>
  );
}
