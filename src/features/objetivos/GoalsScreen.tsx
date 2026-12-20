"use client";
import { useLayoutEffect, useState } from "react";
import Goals from "./Goals";

const reais = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export default function GoalsScreen() {
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => setReady(true), []);
  return ready ? <Goals format={(value) => reais.format(value / 100)} /> : null;
}
