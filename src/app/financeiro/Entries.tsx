import ConfirmAction from "../ConfirmAction";
import { AccountSelect, Bank } from "./Bank";
import { useEffect, useRef, useState } from "react";
import {
	ArrowDownLeft,
	ArrowUpRight,
	X,
	Pencil,
	Trash2,
	ArrowLeftRight,
} from "lucide-react";
import type { Catalog } from "./catalog";
import Link from "next/link";
import { type Entry, parseMoney } from "./ledger";
export function Editor({
	entry,
	save,
	close,
	options,
}: {
	entry: Entry;
	save: (e: Entry, remove?: boolean) => void;
	close: () => void;
	options: Catalog;
}) {
	const [income, chooseType] = useState(entry.cents >= 0);
	const ref = useRef<HTMLDialogElement>(null);
	const [error, setError] = useState("");
	useEffect(() => {
		ref.current?.showModal();
	}, []);
	return (
		<dialog
			ref={ref}
			onCancel={close}
			aria-label="Lançamento"
			className="vt-editor"
		>
			<form
				className="fields"
				onSubmit={(e) => {
					e.preventDefault();
					const data = new FormData(e.currentTarget);
					const get = (key: string) => String(data.get(key)).trim();
					const cents = parseMoney(get("amount"));
					if (!cents || !get("title") || !get("category"))
						return setError(
							"Preencha os campos e informe um valor entre 0,01 e 999.999.999,99.",
						);
					save({
						id: entry.id || crypto.randomUUID(),
						title: get("title"),
						category: get("category"),
						account: get("account") || undefined,
						date: get("date"),
						cents: cents * Number(get("type")),
					});
				}}
			>
				<div className="vd-between">
					<h2>{entry.id ? "Editar" : "Novo"} lançamento</h2>
					<button type="button" aria-label="Fechar" onClick={close}>
						<X />
					</button>
				</div>
				<label>
					Tipo
					<select
						onChange={(e) => chooseType(+e.target.value > 0)}
						value={income ? 1 : -1}
						name="type"
					>
						<option value="1">Entrada</option>
						<option value="-1">Saída</option>
					</select>
				</label>
				<label>
					Descrição
					<input
						name="title"
						maxLength={100}
						required
						defaultValue={entry.title}
					/>
				</label>
				<label>
					Valor (R$)
					<input
						name="amount"
						inputMode="decimal"
						required
						placeholder="0,00"
						defaultValue={
							entry.cents
								? (Math.abs(entry.cents) / 100).toFixed(2).replace(".", ",")
								: ""
						}
					/>
				</label>
				<label>
					Data
					<input
						type="date"
						name="date"
						min="1900-01-01"
						max="2999-12-31"
						required
						defaultValue={entry.date}
					/>
				</label>
				<label>
					Banco ou carteira
					<AccountSelect value={entry.account} accounts={options.account} />
				</label>
				<label>
					Categoria
					<input
						name="category"
						required
						maxLength={45}
						list="cats"
						placeholder="Escolha ou digite uma categoria"
						key={String(income)}
						defaultValue={income === entry.cents >= 0 ? entry.category : ""}
					/>
				</label>
				<datalist id="cats">
					{(income ? options.income : options.expense).map((c) => (
						<option key={c} value={c} />
					))}
				</datalist>
				{error && <p role="alert">{error}</p>}
				<div className="vd-between">
					{entry.id && (
						<ConfirmAction
							title="Excluir movimentação?"
							item={entry.title}
							message={entry.due ? "A movimentação será removida do extrato e a conta vinculada voltará a ficar em aberto." : "Esta ação não poderá ser desfeita."}
							onConfirm={() => save(entry, true)}
						>
							<Trash2 /> Excluir
						</ConfirmAction>
					)}
					<button className="vt-save">Salvar</button>
				</div>
			</form>
		</dialog>
	);
}
export function Entries({
	rows,
	month,
	full,
	edit,
	format,
}: {
	rows: Entry[];
	month: number;
	full: boolean;
	edit: (e: Entry) => void;
	format: (v: number) => string;
}) {
	const [query, search] = useState(""),
		[cat, filter] = useState(""),
		[type, choose] = useState(0);
	const list = full
		? rows.filter(
				(e) =>
					(!cat || cat === e.category) &&
					(!type || type * e.cents > 0) &&
					e.title.toLowerCase().includes(query.trim().toLowerCase()),
			)
		: rows.slice(0, 5);
	return (
		<section>
			<div className="vd-between">
				<h2>
					<ArrowLeftRight />
					{full ? "Movimentações" : "Últimas movimentações"}
				</h2>
				{!full && (
					<Link href={"/financeiro?mes=" + month}>
						Ver todas <ArrowUpRight />
					</Link>
				)}
			</div>
			{full && (
				<div className="filters">
					<input
						type="search"
						placeholder="Buscar descrição"
						aria-label="Buscar descrição"
						value={query}
						onChange={(e) => search(e.target.value)}
					/>
					<select
						aria-label="Tipo"
						value={type}
						onChange={(e) => choose(+e.target.value)}
					>
						<option value={0}>Todos os tipos</option>
						<option value={1}>Entradas</option>
						<option value={-1}>Saídas</option>
					</select>
					<select
						aria-label="Categoria"
						value={cat}
						onChange={(e) => filter(e.target.value)}
					>
						<option value="">Todas as categorias</option>
						{[...new Set([...rows.map((e) => e.category), cat])]
							.filter(Boolean)
							.map((c) => (
								<option key={c}>{c}</option>
							))}
					</select>
				</div>
			)}
			{list.length === 0 ? (
				<p className="empty">
					{rows.length
						? "Nenhum resultado para os filtros."
						: "Nenhum lançamento neste mês."}
				</p>
			) : (
				list.map((e) => (
					<button key={e.id} className="entry" onClick={() => edit(e)}>
						<span className={e.cents > 0 ? "pos" : "neg"}>
							{e.cents > 0 ? <ArrowDownLeft /> : <ArrowUpRight />}
						</span>
						<span>
							{e.title}
							<small>
								<Bank name={e.account} /> · {e.category} ·{" "}
								{e.date.split("-").reverse().join("/")}
							</small>
						</span>
						<b className={e.cents > 0 ? "pos" : "neg"}>{format(e.cents)}</b>
						<Pencil />
					</button>
				))
			)}
			{full && (
				<p>
					{list.length} movimentações · Resultado filtrado{" "}
					{format(list.reduce((n, e) => n + e.cents, 0))}
				</p>
			)}
		</section>
	);
}
