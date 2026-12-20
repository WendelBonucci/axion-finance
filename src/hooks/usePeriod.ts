"use client";
import { useLayoutEffect, useState } from "react";
export function usePeriod() {
  const [today, init] = useState<Date>();
  const [allDates, showAll] = useState(true);
  const [month, setMonth] = useState(0);
  useLayoutEffect(() => {
    const now = new Date();
    init(now);

    const q = Number(new URLSearchParams(location.search).get("mes"));
    showAll(!(Number.isInteger(q) && q >= 22800 && q < 36000));
    setMonth(Number.isInteger(q) && q >= 22800 && q < 36000 ? q : now.getFullYear() * 12 + now.getMonth());
  }, []);
  function change(value: string) {
    if (value === "todos") {
      showAll(true);
      history.replaceState(null, "", "?mes=todos");
      return;
    }
    const [year, m] = value.split("-").map(Number);
    if (year < 1900 || year > 2999 || !m) return;
    showAll(false);
    const id = year * 12 + m - 1;

    setMonth(id);
    history.replaceState(null, "", `?mes=${id}`);
  }
  return { today, month, allDates, change };
}
