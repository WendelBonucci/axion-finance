import type { ReactNode } from "react";
import PanelShell from "@/components/layout/PanelShell";
import Session from "@/providers/Session";
import "@/styles/panel/planning.css";
import "@/styles/panel/dashboard.css";
import "@/styles/panel/sections.css";

export default function PanelLayout({ children }: { children: ReactNode }) {
  return (
    <Session>
      <PanelShell>{children}</PanelShell>
    </Session>
  );
}
