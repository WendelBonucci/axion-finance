import type { ReactNode } from "react";
import Session from "../Session";

export default function PanelLayout({ children }: { children: ReactNode }) {
  return <Session>{children}</Session>;
}
