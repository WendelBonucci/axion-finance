import Link from "next/link";
import { useEffect, useState, useRef, type PointerEvent } from "react";
import { Check, GripVertical, Plus, X, Trash2 } from "lucide-react";
import {
	columns,
	priorities,
	progress,
	reorder,
	seed,
	setStatus,
	type Task,
} from "./model";

function Editor({
	task,
	last,
	save,
	close,
	remove,
}: {
	task: Task;
	last: number;
	save: (t: Task) => void;
	close: () => void;
	remove: () => void;
}) {
	const dialog = useRef<HTMLDialogElement>(null);
	const [draft, set] = useState(task);
	const [item, input] = useState("");
	const [confirm, ask] = useState(false);
	useEffect(() => {
		dialog.current?.showModal();
	}, []);
	function update(items: Task["items"]) {
		const status =
			items.length && items.every((i) => i.done)
				? 2
				: draft.status === 2 || items.some((i) => i.done)
					? 1
					: draft.status;
		set({ ...draft, items, status });
	}
	function add() {
		if (!item.trim()) return;
		update([...draft.items, { title: item.trim(), done: false }]);
		input("");
	}
	return (
		<dialog
			className="vt-editor"
			ref={dialog}
			onCancel={close}
			aria-label="Detalhes da tarefa"
		>
			<div className="vd-between">
				<h2>{task.id ? "Editar tarefa" : "Nova tarefa"}</h2>
				<button onClick={close} aria-label="Fechar">
					<X />
				</button>
			</div>
			<label>
				Título
				<input
					autoFocus
					value={draft.title}
					maxLength={140}
					onChange={(e) => set({ ...draft, title: e.target.value })}
				/>
			</label>
			<div className="edit-fields">
				<label>
					Prioridade
					<select
						value={draft.priority}
						onChange={(e) => set({ ...draft, priority: +e.target.value })}
					>
						{priorities.map((v, i) => (
							<option key={v} value={i}>
								{v}
							</option>
						))}
					</select>
				</label>
				<label>
					Dia
					<input
						type="number"
						min={1}
						max={last}
						value={draft.day || ""}
						onChange={(e) => set({ ...draft, day: +e.target.value })}
					/>
				</label>
			</div>
			<label>
				Coluna
				<select
					value={draft.status}
					onChange={(e) => set(setStatus(draft, +e.target.value))}
				>
					{columns.map((v, i) => (
						<option key={v} value={i}>
							{v}
						</option>
					))}
				</select>
			</label>
			<div className="vd-between">
				<h3>Checklist</h3>
				{progress(draft)}%
			</div>
			{draft.items.map((v, i) => (
				<div className="edit-item" key={i}>
					<label>
						<input
							type="checkbox"
							checked={v.done}
							onChange={() =>
								update(
									draft.items.map((a, j) =>
										i === j ? { ...a, done: !a.done } : a,
									),
								)
							}
						/>
						{v.title}
					</label>
					<button
						aria-label={"Remover " + v.title}
						onClick={() => update(draft.items.filter((_, j) => j !== i))}
					>
						<X />
					</button>
				</div>
			))}
			<div className="edit-item">
				<input
					placeholder="Adicionar subtarefa"
					aria-label="Adicionar subtarefa"
					value={item}
					maxLength={140}
					onChange={(e) => input(e.target.value)}
					onKeyDown={(e) => {
						if (e.key === "Enter") add();
					}}
				/>
				<button aria-label="Adicionar item" onClick={add}>
					<Plus />
				</button>
			</div>
			{task.status === 2 && draft.status !== 2 && (
				<p>Ao reabrir, confira quais itens devem ficar marcados.</p>
			)}
			<div className="vd-between">
				{task.id && (
					<button onClick={() => (confirm ? remove() : ask(true))}>
						<Trash2 />
						{confirm ? "Confirmar exclusão" : "Excluir"}
					</button>
				)}
				<button
					className="vt-save"
					disabled={
						!draft.title.trim() ||
						!Number.isInteger(draft.day) ||
						draft.day < 1 ||
						draft.day > last
					}
					onClick={() =>
						save(
							item.trim()
								? {
										...draft,
										status: draft.status === 2 ? 1 : draft.status,
										items: [
											...draft.items,
											{ title: item.trim(), done: false },
										],
									}
								: draft,
						)
					}
				>
					Salvar
				</button>
			</div>
		</dialog>
	);
}

export default function Tasks({
	month,
	last,
	board,
}: {
	month: number;
	last: number;
	board: boolean;
}) {
	const key = "vt-board-" + month;
	const [tasks, set] = useState<Task[]>([]);
	const [error, warn] = useState(false);
	const [editing, edit] = useState<Task | null>(null);
	const [drag, show] = useState<{
		id: string;
		x: number;
		y: number;
		status: number;
		before?: string;
	} | null>(null);
	useEffect(() => {
		function read() {
			try {
				const stored = JSON.parse(localStorage.getItem(key) || "null");
				set(
					Array.isArray(stored)
						? stored
						: seed(
								JSON.parse(
									localStorage.getItem("vt-demo-tasks-" + month) || "null",
								),
							),
				);
			} catch {
				warn(true);
				set(seed(null));
			}
		}
		read();
		window.addEventListener("storage", read);
		window.addEventListener("pageshow", read);
		return () => {
			window.removeEventListener("storage", read);
			window.removeEventListener("pageshow", read);
		};
	}, [key, month]);
	function commit(next: Task[]) {
		set(next);
		edit(null);
		try {
			localStorage.setItem(key, JSON.stringify(next));
		} catch {
			warn(true);
		}
	}
	function point(e: PointerEvent) {
		if (!drag) return;
		const x = e.clientX,
			y = e.clientY;
		const col = document
			.elementFromPoint(x, y)
			?.closest<HTMLElement>("[data-column]");
		const before = Array.from(
			col?.querySelectorAll<HTMLElement>("[data-task]") || [],
		).find((el) => {
			const r = el.getBoundingClientRect();
			return el.dataset.task !== drag.id && y < r.top + r.height / 2;
		})?.dataset.task;
		show({
			...drag,
			x,
			y,
			status: col ? Number(col.dataset.column) : -1,
			before,
		});
	}
	useEffect(() => {
		if (!drag) return;
		const timer = setInterval(() => {
			if (drag.y < 85) window.scrollBy(0, -18);
			else if (drag.y > innerHeight - 85) window.scrollBy(0, 18);
		}, 20);
		return () => clearInterval(timer);
	}, [drag]);
	const done = tasks.filter((t) => t.status === 2).length;
	const note = error && <p role="alert">Armazenamento local indisponível.</p>;
	const a =
		(tasks.filter((t) => t.status === 0).length * 100) / (tasks.length || 1);
	const b = 100 - (done * 100) / (tasks.length || 1);
	if (!board)
		return (
			<section>
				<div className="vd-between">
					<h2>Tarefas do mês</h2>
					<Link href={"/tarefas?mes=" + month}>Ver quadro ↗</Link>
				</div>
				<div className="activity">
					<div
						className="ring"
						style={{
							background: tasks.length
								? `conic-gradient(#9caebf 0 ${a}%, #6e9eef ${a}% ${b}%, #44dfa9 ${b}% 100%)`
								: "#39404b",
						}}
					>
						<b>{tasks.length}</b>
					</div>
					<div>
						{columns.map((v, i) => (
							<div className="vd-between" key={v}>
								<span>{v}</span>
								{tasks.filter((t) => t.status === i).length}
							</div>
						))}
					</div>
				</div>
				<p aria-live="polite">
					{Math.round((done * 100) / (tasks.length || 1))}% · {done} de{" "}
					{tasks.length} concluídas
				</p>
				{note}
				<progress
					value={done}
					max={tasks.length || 1}
					aria-label="Tarefas concluídas"
				/>
				<details>
					<summary>Detalhes das tarefas</summary>
					{[...tasks]
						.sort((a, b) => Number(a.status === 2) - Number(b.status === 2))
						.map((t) => (
							<div className="vt-summary" key={t.id}>
								<button
									aria-label={
										(t.status === 2 ? "Reabrir " : "Concluir ") + t.title
									}
									onClick={() =>
										commit(reorder(tasks, t.id, t.status === 2 ? 1 : 2))
									}
								>
									{t.status === 2 ? <Check /> : <span />}
								</button>
								<div>
									{t.title}
									<small>
										{t.status === 2
											? "100% concluído"
											: columns[t.status] +
												" · Dia " +
												t.day +
												(t.items.length ? " · " + progress(t) + "%" : "")}
									</small>
								</div>
							</div>
						))}
				</details>
				{!tasks.length && <p>Sem tarefas neste mês.</p>}
			</section>
		);
	return (
		<>
			<p>
				{done} de {tasks.length} concluídas · Salvas neste navegador
			</p>
			{note}
			<div className="vd-grid vt-columns">
				{columns.map((name, status) => {
					const list = tasks.filter((t) => t.status === status);
					return (
						<section
							key={name}
							data-column={status}
							className={drag?.status === status ? "target" : ""}
						>
							<h2>
								{name} <small>{list.length}</small>
							</h2>
							{list.map((t, i) => (
								<article
									key={t.id}
									data-task={t.id}
									className={
										drag?.before === t.id
											? "insert"
											: drag?.id === t.id
												? "moving"
												: ""
									}
								>
									<button
										className="vt-grip"
										aria-label={"Mover " + t.title + " com setas"}
										onPointerDown={(e) => {
											e.currentTarget.setPointerCapture(e.pointerId);
											show({
												id: t.id,
												x: e.clientX,
												y: e.clientY,
												status,
												before: t.id,
											});
										}}
										onPointerMove={point}
										onPointerCancel={() => show(null)}
										onPointerUp={() => {
											if (drag && drag.status >= 0)
												commit(reorder(tasks, t.id, drag.status, drag.before));
											show(null);
										}}
										onKeyDown={(e) => {
											if (
												![
													"ArrowUp",
													"ArrowDown",
													"ArrowLeft",
													"ArrowRight",
												].includes(e.key)
											)
												return;
											e.preventDefault();
											if (e.key === "ArrowUp" && i > 0)
												commit(reorder(tasks, t.id, status, list[i - 1].id));
											if (e.key === "ArrowDown" && i < list.length - 1)
												commit(reorder(tasks, t.id, status, list[i + 2]?.id));
											if (e.key === "ArrowLeft" && status > 0)
												commit(reorder(tasks, t.id, status - 1));
											if (e.key === "ArrowRight" && status < 2)
												commit(reorder(tasks, t.id, status + 1));
										}}
									>
										<GripVertical />
									</button>
									<button className="vt-card" onClick={() => edit(t)}>
										<span className={"priority p" + t.priority}>
											{priorities[t.priority]}
										</span>
										<b>{t.title}</b>
										<small>
											Dia {t.day}{" "}
											{t.items.length > 0 &&
												" · " +
													t.items.filter((v) => v.done).length +
													"/" +
													t.items.length +
													" itens"}{" "}
											{status === 2 && " · ✓ 100%"}
										</small>
										{!!t.items.length && (
											<progress value={progress(t)} max={100} />
										)}
									</button>
								</article>
							))}
							<button
								className={
									"vt-add " +
									(drag?.status === status && !drag.before ? "insert" : "")
								}
								onClick={() =>
									edit({
										id: "",
										title: "",
										status,
										items: [],
										priority: 1,
										day: 1,
									})
								}
							>
								<Plus />
								Adicionar tarefa
							</button>
						</section>
					);
				})}
			</div>
			{drag && (
				<div className="vt-ghost" style={{ left: drag.x, top: drag.y }}>
					{tasks.find((t) => t.id === drag.id)?.title}
				</div>
			)}
			{editing && (
				<Editor
					task={editing}
					last={last}
					close={() => edit(null)}
					remove={() => commit(tasks.filter((t) => t.id !== editing.id))}
					save={(t) =>
						commit(
							t.id
								? tasks.map((v) => (v.id === t.id ? t : v))
								: [...tasks, { ...t, id: crypto.randomUUID() }],
						)
					}
				/>
			)}
		</>
	);
}
