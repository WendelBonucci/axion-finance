"use client";
import { usePeriod } from "@/hooks/usePeriod";
import Exchange from "./Exchange";
export default function ExchangeScreen() {
  const { month, allDates, change, today } = usePeriod();
  if (!today) return null;
  return <Exchange allDates={allDates} change={change} month={month} />;
}
