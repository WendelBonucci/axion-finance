"use client";
import {
  ArrowLeftRight,
  CalendarDays,
  CalendarRange,
  ChartPie,
  Coins,
  Columns3,
  CreditCard,
  FileChartColumn,
  Landmark,
  LayoutDashboard,
  LogOut,
  NotebookPen,
  PanelLeft,
  ReceiptText,
  Repeat,
  Settings,
  Target,
  Trophy,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useState } from "react";
import "@/features/configuracoes/preferences.css";
import { AdminLink, Tracking } from "@/features/admin/Tracking";
import Welcome from "@/features/configuracoes/Welcome";
import { useLanguage } from "@/i18n/language";
import { preview } from "@/lib/firebase/client";
import { logout } from "@/providers/Session";

import Updates from "./Updates";
import "./navigation.css";
const groups = [
  { title: "", items: [["/home", "Visão geral", LayoutDashboard]] },
  {
    title: "Financeiro",
    items: [
      ["/financeiro", "Financeiro", Wallet],
      ["/minhas-contas", "Minhas contas", Landmark],
      ["/contas", "Contas a pagar", ReceiptText],
      ["/cartoes", "Cartões", CreditCard],
      ["/assinaturas", "Assinaturas", Repeat],
      ["/orcamento", "Orçamento", ChartPie],
      ["/calendario", "Calendário financeiro", CalendarRange],
      ["/patrimonio", "Patrimônio", Coins],
      ["/relatorios", "Relatórios", FileChartColumn],
    ],
  },
  {
    title: "Atividades",
    items: [
      ["/tarefas", "Atividades", Columns3],
      ["/agenda", "Agenda", CalendarDays],
      ["/objetivos", "Objetivos", Target],
      ["/notas", "Notas", NotebookPen],
      ["/conquistas", "Conquistas", Trophy],
    ],
  },
  { title: "Ferramentas", items: [["/cambio", "Câmbio", ArrowLeftRight]] },
] satisfies { title: string; items: [string, string, typeof Wallet][] }[];
const links = groups.flatMap((g) => g.items);
export default function PanelShell({ children }: { children: ReactNode }) {
  const { t: tr } = useLanguage();
  const [menu, toggle] = useState(false);
  const route = usePathname();
  const current = links.find(([href]) => href === route);
  return (
    <div className={`vd ${menu ? "expanded" : ""}`}>
      {menu && <button type="button" className="shade" aria-label="Fechar menu" onClick={() => toggle(false)} />}
      <aside>
        <Link className="brand" href="/home" onClick={() => toggle(false)}>
          <i style={{ transform: "rotate(180deg)" }} />
          Axion
        </Link>
        <nav className="ax-nav">
          {groups.map((g) => (
            <div key={g.title}>
              {g.title && <h2>{tr(g.title)}</h2>}
              {g.items.map(([href, label, Icon]) => (
                <Link key={href} href={href} aria-current={route === href ? "page" : undefined} onClick={() => toggle(false)}>
                  <Icon />
                  <span>{tr(label)}</span>
                </Link>
              ))}
            </div>
          ))}
        </nav>
        {!preview && <AdminLink close={() => toggle(false)} />}
        <Updates />
        <Link className="ax-settings" href="/configuracoes" aria-current={route === "/configuracoes" ? "page" : undefined} onClick={() => toggle(false)}>
          <Settings />
          <span>{tr("Configurações")}</span>
        </Link>
        <button type="button" className="exit" onClick={logout}>
          <LogOut />
          {preview ? tr("Sair da prévia") : tr("Sair da conta")}
        </button>
      </aside>
      {!preview && <Welcome />}
      <div className="workspace">
        <header>
          <button type="button" aria-label="Alternar menu" onClick={() => toggle(!menu)}>
            <PanelLeft />
          </button>
          {route === "/admin" ? "Administração" : route === "/configuracoes" ? tr("Configurações") : current ? tr(current[1]) : "Axion"}
          {route === "/cambio" ? <small>USD · EUR · BRL</small> : preview ? <small>Dados locais · sem sincronização</small> : null}
        </header>
        <main>
          {!preview && <Tracking path={route} />}
          {children}
        </main>
        <footer className="ax-credit">desenvolvido por Wendell Bonucci</footer>
      </div>
    </div>
  );
}
