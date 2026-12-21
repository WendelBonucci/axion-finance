"use client";
import {
  ArrowLeftRight,
  CalendarDays,
  Columns3,
  CreditCard,
  FileChartColumn,
  LayoutDashboard,
  LogOut,
  PanelLeft,
  ReceiptText,
  Settings,
  Target,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { loadWallpaper } from "@/features/configuracoes/wallpaper";
import "@/features/configuracoes/preferences.css";
import Welcome from "@/features/configuracoes/Welcome";
import { useLanguage } from "@/i18n/language";
import { preview } from "@/lib/firebase/client";
import { logout } from "@/providers/Session";

const links = [
  ["/home", "Visão geral", LayoutDashboard],
  ["/financeiro", "Financeiro", Wallet],
  ["/contas", "Contas a pagar", ReceiptText],
  ["/tarefas", "Atividades", Columns3],
  ["/agenda", "Agenda", CalendarDays],
  ["/cartoes", "Cartões", CreditCard],
  ["/objetivos", "Objetivos", Target],
  ["/relatorios", "Relatórios", FileChartColumn],
  ["/cambio", "Câmbio", ArrowLeftRight],
] as const;
export default function PanelShell({ children }: { children: ReactNode }) {
  const { t: tr } = useLanguage();
  const [menu, toggle] = useState(false);
  useEffect(loadWallpaper, []);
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
        <nav>
          {links.map(([href, label, Icon]) => (
            <Link key={href} href={href} prefetch={true} aria-current={route === href ? "page" : undefined} onClick={() => toggle(false)}>
              <Icon />
              <span>{tr(label)}</span>
            </Link>
          ))}
        </nav>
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
          {route === "/configuracoes" ? tr("Configurações") : current ? tr(current[1]) : "Axion"}
          {route === "/cambio" ? <small>USD · EUR · BRL</small> : preview ? <small>Dados locais · sem sincronização</small> : null}
        </header>
        <main key={route}>{children}</main>
        <footer className="ax-credit">desenvolvido por Wendell Bonucci</footer>
      </div>
    </div>
  );
}
