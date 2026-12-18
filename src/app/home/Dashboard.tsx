"use client";
import Link from "next/link";
import { useState, useEffect } from "react";
import {
	Wallet,
	TrendingUp,
	TrendingDown,
	Scale,
	Columns3,
	LayoutDashboard,
	PanelLeft,
	LogOut,
	Eye,
	EyeOff,
	Plus,
	ChartNoAxesColumn,
	ChartLine,
	CalendarDays,
} from "lucide-react";
import { Statement, Categories } from "../financeiro/Statement";
import { ArrowLeftRight } from "lucide-react";
import Exchange from "../cambio/Exchange";
import Tasks from "./Tasks";
import Landscape from "../Landscape";
import { Entries, Editor } from "../financeiro/Entries";
import { type Entry, period, totals } from "../financeiro/ledger";
import "./dashboard.css";
import "./sections.css";

const storage = "valtrenza-ledger-v1";
const reais = new Intl.NumberFormat("pt-BR", {
	style: "currency",
	currency: "BRL",
});
const links = [
	["/home", "Visão geral", LayoutDashboard],
	["/financeiro", "Financeiro", Wallet],
	["/cambio", "Câmbio", ArrowLeftRight],
	["/tarefas", "Atividades", Columns3],
] as const;
export default function Dashboard({
	exchange = false,
	board = false,
	finance = false,
}: {
	exchange?: boolean;
	board?: boolean;
	finance?: boolean;
}) {
	const [today, init] = useState<Date>();
	const [month, setMonth] = useState(0);
	const [menu, toggle] = useState(false);
	const [hidden, hide] = useState(false);
	const [range, span] = useState(6);
	const [entries, set] = useState<Entry[]>([]);
	const [editing, edit] = useState<Entry | null>(null);
	const [error, warn] = useState("");
	const [locked, lock] = useState(true);
	useEffect(() => {
		const now = new Date();
		init(now);
		const q = Number(new URLSearchParams(location.search).get("mes"));
		setMonth(
			Number.isInteger(q) && q >= 22800 && q < 36000
				? q
				: now.getFullYear() * 12 + now.getMonth(),
		);
		function read() {
			try {
				const data = JSON.parse(localStorage.getItem(storage) || "[]");
				if (
					!Array.isArray(data) ||
					!data.every(
						(e) =>
							Number.isSafeInteger(e.cents) &&
							["date", "title", "category", "id"].every(
								(k) => typeof e[k] === "string",
							),
					)
				)
					throw Error();
				set(data);
				lock(false);
				warn("");
			} catch {
				lock(true);
				warn(
					"Não foi possível ler os lançamentos. Gravação bloqueada para preservar os dados.",
				);
			}
		}
		read();
		window.addEventListener("storage", read);
		window.addEventListener("pageshow", read);
		return () => {
			window.removeEventListener("storage", read);
			window.removeEventListener("pageshow", read);
		};
	}, []);
	if (!today) return <main>Carregando…</main>;
	const current = exchange ? 2 : board ? 3 : finance ? 1 : 0;
	function change(value: string) {
		const [year, m] = value.split("-").map(Number);
		if (year < 1900 || year > 2999 || !m) return;
		const id = year * 12 + m - 1;
		setMonth(id);
		history.replaceState(null, "", "?mes=" + id);
	}
	function save(e: Entry, remove = false) {
		if (locked) return;
		const next = entries.filter((v) => v.id !== e.id);
		if (!remove) next.unshift(e);
		try {
			if (JSON.stringify(entries) !== (localStorage.getItem(storage) || "[]"))
				throw Error();
			localStorage.setItem(storage, JSON.stringify(next));
			set(next);
			warn("");
			if (!remove) change(e.date);
		} catch {
			warn(
				"Alteração não salva. Confira o armazenamento e recarregue a página.",
			);
		}
		edit(null);
	}
	const format = (value: number) =>
		hidden ? "R$ ••••" : reais.format(value / 100);
	const summary = totals(entries, month);
	const { balance, revenue, expense, result, count, rows } = summary;
	const metrics = [
		["Saldo total", balance, "Acumulado até o mês", Wallet],
		["Receitas", revenue, count + " entradas", TrendingUp],
		["Despesas", expense, rows.length - count + " saídas", TrendingDown],
		["Resultado mensal", result, "Receitas menos despesas", Scale],
	] as const;
	const series = Array.from({ length: range }, (_, i) => {
		const id = month - range + i + 1;
		return {
			...totals(entries, id),
			name: new Date(Math.floor(id / 12), id % 12, 1)
				.toLocaleString("pt-BR", { month: "short" })
				.replace(".", ""),
		};
	});
	const max = Math.max(1, ...series.flatMap((s) => [s.revenue, s.expense]));
	const balances = series.map((s) => s.balance),
		low = Math.min(0, ...balances),
		high = Math.max(0, ...balances);
	const points = balances.map((n, i) => [
		(i * 480) / (range - 1),
		138 - (128 * (n - low)) / (high - low || 1),
	]);
	return (
		<div className={"vd " + (menu ? "expanded" : "")}>
			{menu && (
				<button
					className="shade"
					aria-label="Fechar menu"
					onClick={() => toggle(false)}
				/>
			)}
			<aside>
				<Link className="brand" href="/home">
					<i />
					Valtrenza
				</Link>
				<nav>
					{links.map(([href, label, Icon], i) => (
						<Link
							key={href}
							href={href + "?mes=" + month}
							aria-current={current === i ? "page" : undefined}
							onClick={() => toggle(false)}
						>
							<Icon />
							{label}
						</Link>
					))}
				</nav>
				<Link className="exit" href="/">
					<LogOut />
					Sair da prévia
				</Link>
			</aside>
			<div className="workspace">
				<header>
					<button aria-label="Alternar menu" onClick={() => toggle(!menu)}>
						<PanelLeft />
					</button>
					{links[current][1]}
					<small>
						{exchange ? "USD · EUR · BRL" : "Dados locais · sem sincronização"}
					</small>
				</header>
				<main>
					{exchange ? (
						<Exchange />
					) : (
						<>
							<div className="banner">
								<Landscape />
								<small>
									<CalendarDays />
									{today.toLocaleDateString("pt-BR", { dateStyle: "full" })}
								</small>
								<h1>{finance ? "Gestão financeira" : links[current][1]}</h1>
								<p>
									{board
										? "Organize prioridades e acompanhe prazos."
										: finance
											? "Gerencie entradas, saídas e categorias."
											: "Suas finanças e atividades do mês."}
								</p>
							</div>
							<div className="tools">
								<h2>{board ? "Quadro de atividades" : "Resumo financeiro"}</h2>
								{!board && (
									<button
										aria-label={hidden ? "Mostrar valores" : "Ocultar valores"}
										onClick={() => hide(!hidden)}
									>
										{hidden ? <EyeOff /> : <Eye />}
									</button>
								)}
								<input
									type="month"
									aria-label="Mês"
									value={period(month)}
									min="1900-01"
									max="2999-12"
									onChange={(e) => change(e.target.value)}
								/>
								{!board && (
									<button
										className="new"
										disabled={locked}
										onClick={() =>
											edit({
												id: "",
												title: "",
												category: "",
												date:
													period(month) +
													"-" +
													(month === today.getFullYear() * 12 + today.getMonth()
														? String(today.getDate()).padStart(2, "0")
														: "01"),
												cents: 0,
											})
										}
									>
										<Plus />
										Novo lançamento
									</button>
								)}
							</div>
							{error && <p role="alert">{error}</p>}
							{board ? (
								<Tasks
									key={month}
									board
									month={month}
									last={new Date(
										Math.floor(month / 12),
										(month % 12) + 1,
										0,
									).getDate()}
								/>
							) : (
								<>
									<div className="metrics">
										{metrics.map(([name, n, info, Icon]) => (
											<section key={name}>
												<h3>
													<Icon />
													{name}
												</h3>
												<strong>{format(n)}</strong>
												<small>{info}</small>
											</section>
										))}
									</div>
									<div
										className={finance ? "overview finance-view" : "overview"}
									>
										{finance && (
											<Statement
												key={month}
												entries={entries}
												month={month}
												edit={edit}
												save={save}
												format={format}
											/>
										)}
										<section>
											<div className="vd-between">
												<h2>
													<ChartNoAxesColumn />
													Fluxo financeiro
												</h2>
												<select
													aria-label="Histórico"
													value={range}
													onChange={(e) => span(+e.target.value)}
												>
													{[3, 6, 12].map((n) => (
														<option key={n} value={n}>
															{n} meses
														</option>
													))}
												</select>
											</div>
											<p className="legend">
												<span>● Entradas</span>　● Saídas
											</p>
											{hidden ? (
												<p>Valores ocultos</p>
											) : (
												<div className="plot">
													{series.map((s) => (
														<div
															key={s.name}
															title={
																s.name +
																" · " +
																format(s.revenue) +
																" / " +
																format(s.expense)
															}
														>
															<div className="bars">
																{[s.revenue, s.expense].map((v, i) => (
																	<i
																		key={i}
																		aria-label={format(v)}
																		style={{
																			height: (v / max) * 92 + "%",
																			visibility: v ? "visible" : "hidden",
																		}}
																	/>
																))}
															</div>
															<small>{s.name}</small>
														</div>
													))}
												</div>
											)}
											{!hidden &&
												max === 1 &&
												!series.some((s) => s.rows.length) && (
													<small>
														Adicione lançamentos para preencher o gráfico.
													</small>
												)}
										</section>
										{finance ? (
											hidden ? (
												<section>Valores ocultos</section>
											) : (
												<Categories rows={rows} format={format} />
											)
										) : (
											<Tasks
												key={month}
												board={false}
												month={month}
												last={31}
											/>
										)}
										{!finance && (
											<Entries
												key={month}
												full={false}
												rows={rows}
												format={format}
												month={month}
												edit={edit}
											/>
										)}
										{!finance && (
											<section>
												<h2>
													<ChartLine />
													Evolução do saldo
												</h2>
												{hidden ? (
													<p>Valores ocultos</p>
												) : (
													<>
														<div className="vd-between">
															<small>{format(low)}</small>
															<small>{format(high)}</small>
														</div>
														<svg className="trend" viewBox="-6 0 492 148">
															<polygon
																points={
																	"0,145 " + points.join(" ") + " 480,145"
																}
																fill="#39dda31a"
															/>
															<polyline
																points={points.join(" ")}
																fill="none"
																stroke="currentColor"
																strokeWidth="3"
															/>
															{points.map(([x, y], i) => (
																<circle
																	key={x}
																	cx={x}
																	cy={y}
																	r="4"
																	fill="currentColor"
																>
																	<title>{format(balances[i])}</title>
																</circle>
															))}
														</svg>
														<div className="vd-between">
															<small>{series[0].name}</small>
															<small>{series[range - 1].name}</small>
														</div>
													</>
												)}
											</section>
										)}
									</div>
								</>
							)}
							{editing && (
								<Editor
									entry={editing}
									save={save}
									close={() => edit(null)}
									options={[
										...new Set([
											"Salário",
											"Moradia",
											"Transporte",
											"Alimentação",
											"Saúde",
											"Lazer",
											"Outros",
											...entries.map((e) => e.category),
										]),
									]}
								/>
							)}
						</>
					)}
				</main>
			</div>
		</div>
	);
}
