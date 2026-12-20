"use client";
import { useLedger } from "@/features/financeiro/useLedger";
import { usePeriod } from "@/hooks/usePeriod";
import Reports from "./Reports";
export default function ReportsScreen() {
  const { month, allDates, today } = usePeriod();
  const { error, all, catalog, format, locked } = useLedger();
  if (!today || locked) return <output>{error}</output>;
  return <Reports all={all} catalog={catalog} format={format} month={month} allDates={allDates} />;
}
