"use client";
import { useLedger } from "@/features/financeiro/useLedger";
import { usePeriod } from "@/hooks/usePeriod";
import Bills from "./Bills";
export default function BillsScreen() {
  const { month, allDates, change, today } = usePeriod();
  const { error, write, all, catalog, save, format, hidden, hide, locked } = useLedger(true);
  if (!today) return null;
  return (
    <>
      {error && <p role="alert">{error}</p>}
      <Bills
        batch={(items) => {
          try {
            write([...items, ...all], catalog);
            return true;
          } catch {
            return false;
          }
        }}
        allDates={allDates}
        entries={all}
        month={month}
        change={change}
        save={save}
        catalog={catalog}
        format={format}
        hidden={hidden}
        hide={hide}
        locked={locked}
      />
    </>
  );
}
