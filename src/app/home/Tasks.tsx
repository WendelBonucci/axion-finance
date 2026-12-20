import { ArrowUpRight, Check, GripVertical, Plus, Trash2, X } from "lucide-react";
import Link from "next/link";
import { type PointerEvent, useEffect, useRef, useState } from "react";
import { preview } from "@/lib/firebase";
import CalendarField from "../CalendarField";
import { period } from "../financeiro/ledger";
import { dayOf } from "../financeiro/planning";
import { useLanguage } from "../language";
import { useStore } from "../Session";
import { columns, priorities, progress, reorder, seed, setStatus, type Task } from "./model";
import TaskPie from "./TaskPie";

const draftSize = (task: Task) => new TextEncoder().encode(JSON.stringify(task)).length;
const order = [0, 1, 3, 2];
function Editor({
  task,
  initial,
  save,
  close,
  remove,
}: {
  task: Task;
  initial: string;
  save: (t: Task, date: string, repeat: number) => void;
  close: () => void;
  remove: () => void;
}) {
  const { t: tr } = useLanguage();

  const [selected, select] = useState(initial);
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, set] = useState<Task>(() => ({ ...task, items: task.items.map((item, index) => ({ ...item, id: item.id ?? `legacy-${index}` })) }));
  const [item, input] = useState("");
  const [repeat, times] = useState(1);
  const [notice, report] = useState("");
  const [loading, wait] = useState(false);
  const [confirm, ask] = useState(false);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  function update(items: Task["items"]) {
    const status = items.length && items.every((i) => i.done) ? 2 : draft.status === 2 || items.some((i) => i.done) ? 1 : draft.status;
    set({ ...draft, items, status });
  }
  function add() {
    if (!item.trim()) return;
    update([...draft.items, { id: crypto.randomUUID(), title: item.trim(), done: false }]);
    input("");
  }
  return (
    <dialog className="vt-editor task-dialog" ref={dialog} onCancel={close} aria-label="Detalhes da tarefa">
      <div className="vd-between">
        <h2>{task.id ? tr("Editar tarefa") : tr("Nova tarefa")}</h2>
        <button type="button" onClick={close} aria-label={tr("Fechar")}>
          <X />
        </button>
      </div>
      <label>
        {tr("Título")}
        <input autoFocus value={draft.title} maxLength={140} onChange={(e) => set({ ...draft, title: e.target.value })} />
      </label>
      <label>
        {tr("Descrição")}
        <textarea rows={2} maxLength={500} value={draft.description || ""} onChange={(e) => set({ ...draft, description: e.target.value })} />
      </label>
      <label>
        {tr("Categoria")}
        <input maxLength={50} value={draft.category || ""} onChange={(e) => set({ ...draft, category: e.target.value })} />
      </label>
      <div className="edit-fields">
        <label>
          {tr("Prioridade")}
          <select value={draft.priority} onChange={(e) => set({ ...draft, priority: +e.target.value })}>
            {priorities.map((v, i) => (
              <option key={tr(v)} value={i}>
                {tr(v)}
              </option>
            ))}
          </select>
        </label>
        <CalendarField initial={initial} onChange={select} />
      </div>
      <label>
        {tr("Coluna")}
        <select value={draft.status} onChange={(e) => set(setStatus(draft, +e.target.value))}>
          {order.map((i) => (
            <option key={i} value={i}>
              {tr(columns[i])}
            </option>
          ))}
        </select>
      </label>
      <div className="vd-between">
        <h3>Checklist</h3>
        {progress(draft)}%
      </div>
      {draft.items.map((v, i) => (
        <div className="edit-item" key={v.id}>
          <label>
            <input type="checkbox" checked={v.done} onChange={() => update(draft.items.map((a, j) => (i === j ? { ...a, done: !a.done } : a)))} />
            {v.title}
          </label>
          <button type="button" aria-label={`Remover ${v.title}`} onClick={() => update(draft.items.filter((_, j) => j !== i))}>
            <X />
          </button>
        </div>
      ))}
      <div className="edit-item">
        <input
          placeholder={tr("Adicionar subtarefa")}
          aria-label={tr("Adicionar subtarefa")}
          value={item}
          maxLength={140}
          onChange={(e) => input(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") add();
          }}
        />
        <button type="button" aria-label="Adicionar item" onClick={add}>
          <Plus />
        </button>
      </div>
      {!task.id && (
        <label>
          Repetir mensalmente · meses (inclui o atual)
          <input type="number" min="1" max="24" value={repeat || ""} onChange={(e) => times(Number(e.target.value))} />
        </label>
      )}
      <label>
        Anexos · PDF, JPG ou PNG até 100 KB
        <input
          type="file"
          accept=".pdf,.png,.jpg,.jpeg"
          disabled={loading}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            if (file.size > 100000 || !["application/pdf", "image/png", "image/jpeg"].includes(file.type))
              return report("Escolha um PDF, JPG ou PNG de até 100 KB.");
            const reader = new FileReader();
            wait(true);
            report("");
            reader.onload = () =>
              set((old) => ({ ...old, attachments: [...(old.attachments ?? []), { id: crypto.randomUUID(), name: file.name, url: String(reader.result) }] }));
            reader.onerror = () => report("Falha ao ler anexo.");
            reader.onloadend = () => wait(false);
            reader.readAsDataURL(file);
          }}
        />
      </label>
      {draft.attachments?.map((a) => (
        <div className="ax-line" key={a.id}>
          <a className="pos" download={a.name} href={/^data:(application\/pdf|image\/(jpeg|png));base64,[a-zA-Z0-9+/=]+$/.test(a.url) ? a.url : undefined}>
            {a.name}
          </a>
          <button type="button" onClick={() => set({ ...draft, attachments: draft.attachments?.filter((v) => v !== a) })}>
            Remover
          </button>
        </div>
      ))}
      {notice && <p role="alert">{notice}</p>}
      {task.status === 2 && draft.status !== 2 && <p>Ao reabrir, confira quais itens devem ficar marcados.</p>}
      <div className="vd-between">
        {task.id && (
          <button type="button" onClick={() => (confirm ? remove() : ask(true))}>
            <Trash2 />
            {confirm ? tr("Confirmar exclusão") : tr("Excluir")}
          </button>
        )}
        <button
          type="button"
          className="vt-save"
          disabled={loading || !Number.isInteger(repeat) || repeat < 1 || repeat > 24 || !draft.title.trim() || !selected}
          onClick={() =>
            save(
              item.trim()
                ? {
                    ...draft,
                    status: draft.status === 2 ? 1 : draft.status,
                    items: [...draft.items, { id: crypto.randomUUID(), title: item.trim(), done: false }],
                  }
                : draft,
              selected,
              repeat,
            )
          }
        >
          {tr("Salvar")}
        </button>
      </div>
    </dialog>
  );
}

type ListedTask = Task & { sourceMonth?: number; sourceBoard?: string };

export default function Tasks({
  allDates,
  month,
  board,
  initialBoard = "",
  navigate,
}: {
  allDates: boolean;
  month: number;
  board: boolean;
  initialBoard?: string;
  navigate?: (date: string, name: string) => void;
}) {
  const { t: tr } = useLanguage();

  const store = useStore();

  const [boards, changeBoards] = useState<string[]>([]);
  const [active, choose] = useState(initialBoard);
  const [priority, rank] = useState("");
  const [category, tag] = useState("");
  const [deadline, due] = useState("");
  const base = `vt-board-${month}`;
  const key = active ? `${base}-extra-${active}` : base;
  const now = new Date();
  const today = `${period(now.getFullYear() * 12 + now.getMonth())}-${String(now.getDate()).padStart(2, "0")}`;
  const date = (t: ListedTask) => `${period(t.sourceMonth ?? month)}-${String(t.day).padStart(2, "0")}`;
  function reset() {
    rank("");
    tag("");
    due("");
  }
  const boardDialog = useRef<HTMLDialogElement>(null);
  const [issue, reportIssue] = useState("");
  const [creating, setCreating] = useState(false);
  async function create(name: string) {
    if (creating) return;
    if (!name) return reportIssue("Digite um nome para o quadro.");
    if ([tr("Meu quadro"), "Meu quadro", ...boards].some((b) => b.localeCompare(name, "pt-BR", { sensitivity: "base" }) === 0))
      return reportIssue("Já existe um quadro com esse nome.");
    setCreating(true);
    try {
      const next = [...JSON.parse(store.getItem(`${base}-names`) || "[]"), name];
      if (!(await store.setMany(new Map([[`${base}-names`, JSON.stringify(next)]])))) throw Error();
      changeBoards([...boards, name]);
      choose(name);
      reset();
      boardDialog.current?.close();
    } catch {
      reportIssue("Não foi possível criar o quadro. Tente novamente.");
    } finally {
      setCreating(false);
    }
  }
  const [tasks, set] = useState<ListedTask[]>([]);
  const [error, warn] = useState(false);
  const [editing, edit] = useState<Task | null>(null);
  const [drag, show] = useState<{ id: string; x: number; y: number; status: number; before?: string } | null>(null);
  useEffect(() => {
    function read() {
      try {
        if (allDates) {
          const names = new Set<string>(JSON.parse(store.getItem(`${base}-names`) || "[]"));
          const combined: ListedTask[] = [];
          for (const storageKey of store.keys()) {
            if (/^vt-board-\d+-names$/.test(storageKey)) for (const n of JSON.parse(store.getItem(storageKey) || "[]")) names.add(n);
            const match = /^vt-board-(\d+)(?:-extra-(.+))?$/.exec(storageKey);
            if (!match) continue;
            const sourceMonth = Number(match[1]);
            const sourceBoard = match[2] || "";
            if (sourceBoard) names.add(sourceBoard);
            if (active && sourceBoard !== active) continue;
            const rows: Task[] = JSON.parse(store.getItem(storageKey) || "[]");
            for (const row of rows) combined.push({ ...row, sourceMonth, sourceBoard, id: JSON.stringify([storageKey, row.id]) });
          }
          changeBoards([...names]);
          set(combined.sort((a, b) => (b.sourceMonth ?? 0) - (a.sourceMonth ?? 0)));
          return;
        }
        const names: string[] = JSON.parse(store.getItem(`${base}-names`) || "[]");
        changeBoards(names);
        const extras = board
          ? []
          : names.flatMap((n) => {
              const k = `${base}-extra-${n}`;
              return JSON.parse(store.getItem(k) || "[]").map((v: Task) => ({ ...v, id: `${k}|${v.id}` }));
            });
        const stored = JSON.parse(store.getItem(key) || "null");
        set([...(Array.isArray(stored) ? stored : active || !preview ? [] : seed(JSON.parse(store.getItem(`vt-demo-tasks-${month}`) || "null"))), ...extras]);
      } catch {
        warn(true);
        set(preview ? seed(null) : []);
      }
    }
    read();
    window.addEventListener("storage", read);
    window.addEventListener("pageshow", read);
    return () => {
      window.removeEventListener("storage", read);
      window.removeEventListener("pageshow", read);
    };
  }, [key, month, board, base, active, store, allDates]);
  async function saveTask(task: Task, selected: string, repeat: number) {
    const [year, m, day] = selected.split("-").map(Number);
    const target = year * 12 + m - 1;
    const original = allDates && task.id ? (JSON.parse(task.id) as [string, string]) : null;
    const clean: ListedTask = { ...task };
    delete clean.sourceBoard;
    delete clean.sourceMonth;
    const updated = { ...clean, day, id: original?.[1] || task.id || crypto.randomUUID() };
    if (draftSize(task) > 800000 || target + repeat > 36000) return warn(true);
    if (allDates || (repeat > 1 && !task.id)) {
      const boardName = (task as ListedTask).sourceBoard ?? active;
      try {
        const changes = new Map<string, string>();
        for (let i = 0; i < repeat; i++) {
          const root = `vt-board-${target + i}`;
          const dest = boardName ? `${root}-extra-${boardName}` : root;
          const list: Task[] = JSON.parse(store.getItem(dest) || "[]");
          if (boardName) {
            const names: string[] = JSON.parse(store.getItem(`${root}-names`) || "[]");
            if (!names.includes(boardName)) changes.set(`${root}-names`, JSON.stringify([...names, boardName]));
          }
          const copy = i
            ? {
                ...updated,
                id: crypto.randomUUID(),
                status: 0,
                items: updated.items.map((v) => ({ ...v, done: false })),
                attachments: [],
                day: Number(dayOf(target + i, day).slice(-2)),
              }
            : updated;
          if (original && original[0] !== dest) {
            if (list.some((v) => v.id === copy.id)) copy.id = crypto.randomUUID();
            const old: Task[] = JSON.parse(store.getItem(original[0]) || "[]");
            changes.set(original[0], JSON.stringify(old.filter((v) => v.id !== original[1])));
          }
          changes.set(dest, JSON.stringify(list.some((v) => v.id === copy.id) ? list.map((v) => (v.id === copy.id ? copy : v)) : [...list, copy]));
        }
        if (!(await store.setMany(changes))) return warn(true);
        edit(null);
        if (allDates) {
          window.dispatchEvent(new Event("storage"));
          return;
        }
        if (target !== month) navigate?.(selected, active);
        else set(JSON.parse(changes.get(key) || "[]"));
        return;
      } catch {
        return warn(true);
      }
    }
    if (target === month) {
      commit(task.id ? tasks.map((v) => (v.id === task.id ? updated : v)) : [...tasks, updated]);
      return;
    }
    const destination = `vt-board-${target}`;
    const targetKey = active ? `${destination}-extra-${active}` : destination;
    try {
      const rows: Task[] = JSON.parse(store.getItem(targetKey) || "[]");
      const changes = new Map([[targetKey, JSON.stringify([...rows, updated])]]);
      if (active) {
        const namesKey = `${destination}-names`;
        const names: string[] = JSON.parse(store.getItem(namesKey) || "[]");
        if (!names.includes(active)) changes.set(namesKey, JSON.stringify([...names, active]));
      }
      if (task.id) changes.set(key, JSON.stringify(tasks.filter((v) => v.id !== task.id)));
      if (!(await store.setMany(changes))) return warn(true);
      edit(null);
      navigate?.(selected, active);
    } catch {
      warn(true);
    }
  }
  function commit(next: Task[]) {
    if (allDates) {
      const groups = new Map<string, Task[]>();
      for (const v of tasks) groups.set(JSON.parse(v.id)[0], []);
      for (const v of next) {
        const [source, id] = JSON.parse(v.id);
        const row: ListedTask = { ...v, id };
        delete row.sourceMonth;
        delete row.sourceBoard;
        groups.get(source)?.push(row);
      }
      const changes = new Map<string, string>();
      for (const [source, rows] of groups) {
        const prior: Task[] = JSON.parse(store.getItem(source) || "[]");
        const byId = new Map(prior.map((v) => [v.id, JSON.stringify(v)]));
        const changed = rows.length !== prior.length || rows.some((v, i) => v.id !== prior[i]?.id || byId.get(v.id) !== JSON.stringify(v));
        if (changed) changes.set(source, JSON.stringify(rows));
      }
      edit(null);
      set(next);
      if (changes.size)
        void store.setMany(changes).then((ok) => {
          if (!ok) {
            warn(true);
            window.dispatchEvent(new Event("storage"));
          }
        });
      return;
    }
    if (store.version !== 2 && new TextEncoder().encode(JSON.stringify(next)).length > 900000) return warn(true);
    set(next);
    edit(null);
    try {
      store.setItem(key, JSON.stringify(next));
    } catch {
      warn(true);
    }
  }
  const start = useRef<{ id: string; x: number; y: number; pointer: number } | null>(null);
  const moved = useRef(false);

  function dragHandlers(id: string, handle = false) {
    return {
      onPointerDown(e: PointerEvent<HTMLButtonElement>) {
        if (!e.isPrimary || e.button !== 0) return;
        moved.current = false;
        if (!handle && e.pointerType !== "mouse") return;
        start.current = { id, x: e.clientX, y: e.clientY, pointer: e.pointerId };
        e.currentTarget.setPointerCapture(e.pointerId);
      },
      onPointerMove(e: PointerEvent<HTMLButtonElement>) {
        const origin = start.current;
        if (!origin || origin.pointer !== e.pointerId) return;
        if (!moved.current && Math.hypot(e.clientX - origin.x, e.clientY - origin.y) < 6) return;
        moved.current = true;
        show(destination(e, origin.id));
      },
      onPointerUp(e: PointerEvent<HTMLButtonElement>) {
        if (start.current?.pointer !== e.pointerId) return;
        start.current = null;
        show(null);
        if (!moved.current) return;
        const { status, before } = destination(e, id);
        if (status >= 0) commit(reorder(tasks, id, status, before));
      },
      onLostPointerCapture(e: PointerEvent<HTMLButtonElement>) {
        if (start.current?.pointer !== e.pointerId) return;
        start.current = null;
        show(null);
      },
    };
  }

  function destination(e: PointerEvent, id: string) {
    const x = e.clientX,
      y = e.clientY;
    const col = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-column]");
    const before = Array.from(col?.querySelectorAll<HTMLElement>("[data-task]") || []).find((el) => {
      const r = el.getBoundingClientRect();
      return el.dataset.task !== id && y < r.top + r.height / 2;
    })?.dataset.task;
    return { id, x, y, status: col ? Number(col.dataset.column) : -1, before };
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
  const note = error && <p role="alert">Armazenamento indisponível.</p>;
  const counts = order.map((status) => tasks.filter((t) => t.status === status).length);
  if (!board)
    return (
      <section>
        <div className="vd-between">
          <h2>{allDates ? tr("Todas as tarefas") : tr("Tarefas do mês")}</h2>
          <Link href={`/tarefas?mes=${allDates ? "todos" : month}`}>
            {tr("Ver quadro")} <ArrowUpRight />
          </Link>
        </div>
        <div className="activity">
          <TaskPie counts={counts} labels={order.map((i) => columns[i])} />
          <div>
            {order.map((i, index) => (
              <div className="vd-between" key={i}>
                <span>{tr(columns[i])}</span>
                {counts[index]}
              </div>
            ))}
          </div>
        </div>
        <p aria-live="polite">
          {Math.round((done * 100) / (tasks.length || 1))}% · {done} de {tasks.length} {tr("concluídas")}
        </p>
        {note}
        <progress value={done} max={tasks.length || 1} aria-label="Tarefas concluídas" />
        <details>
          <summary>{tr("Detalhes das tarefas")}</summary>
          {[...tasks]
            .sort((a, b) => Number(a.status === 2) - Number(b.status === 2))
            .map((t) => (
              <div className="vt-summary" key={t.id}>
                {t.status === 2 && <Check aria-hidden="true" />}
                <div>
                  {t.title}
                  <small>
                    {t.status === 2
                      ? tr("100% concluído")
                      : `${tr(columns[t.status])} · ${date(t).split("-").reverse().join("/")}${t.items.length ? ` · ${progress(t)}%` : ""}`}
                  </small>
                </div>
              </div>
            ))}
        </details>
        {!tasks.length && <p>{tr("Sem tarefas no período.")}</p>}
      </section>
    );
  return (
    <>
      <p>
        {done} de {tasks.length} {tr("concluídas ·")} {preview ? "Salvas neste navegador" : "Firestore"} · {tr("Arraste os cartões para mudar de etapa")}
      </p>
      {note}
      <div className="filterrow">
        <select
          aria-label="Quadro"
          value={active}
          onChange={(e) => {
            choose(e.target.value);
            reset();
          }}
        >
          <option value="">{allDates ? tr("Todos os quadros") : tr("Meu quadro")}</option>
          {boards.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
        <select aria-label={tr("Prioridades")} value={priority} onChange={(e) => rank(e.target.value)}>
          <option value="">{tr("Prioridades")}</option>
          {priorities.map((n) => (
            <option value={n} key={n}>
              {tr(n)}
            </option>
          ))}
        </select>
        <select aria-label={tr("Categorias")} value={category} onChange={(e) => tag(e.target.value)}>
          <option value="">{tr("Categorias")}</option>
          {[...new Set(tasks.map((t) => t.category || "Sem categoria"))].map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
        <select aria-label={tr("Prazos")} value={deadline} onChange={(e) => due(e.target.value)}>
          <option value="">{tr("Prazos")}</option>
          <option value="Atrasadas">{tr("Atrasadas")}</option>
          <option value="Hoje">{tr("Hoje")}</option>
          <option value="Futuras">{tr("Futuras")}</option>
        </select>
        <button
          type="button"
          className="new"
          onClick={() => {
            reportIssue("");
            boardDialog.current?.querySelector("form")?.reset();
            boardDialog.current?.showModal();
            boardDialog.current?.querySelector("input")?.focus();
          }}
        >
          <Plus />
          {tr("Novo quadro")}
        </button>
      </div>
      <dialog
        ref={boardDialog}
        className="vt-editor task-dialog board-dialog"
        aria-labelledby="board-title"
        onCancel={(e) => {
          if (creating) e.preventDefault();
        }}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void create(String(new FormData(e.currentTarget).get("board") ?? "").trim());
          }}
        >
          <div className="vd-between">
            <h2 id="board-title">{tr("Novo quadro")}</h2>
            <button type="button" disabled={creating} aria-label={tr("Fechar")} onClick={() => boardDialog.current?.close()}>
              <X />
            </button>
          </div>
          <label>
            {tr("Nome do novo quadro")}
            <input name="board" required maxLength={60} onChange={() => reportIssue("")} disabled={creating} />
          </label>
          {issue && <p role="alert">{tr(issue)}</p>}
          <div className="board-controls">
            <button type="button" disabled={creating} onClick={() => boardDialog.current?.close()}>
              {tr("Cancelar")}
            </button>
            <button type="submit" className="new" disabled={creating}>
              <Plus />
              {tr("Criar quadro")}
            </button>
          </div>
        </form>
      </dialog>
      <div className="vd-grid vt-columns">
        {order.map((status, position) => {
          const name = columns[status];
          const list = tasks.filter(
            (t) =>
              t.status === status &&
              (!priority || priorities[t.priority] === priority) &&
              (!category || (t.category || "Sem categoria") === category) &&
              (!deadline || (deadline === "Hoje" ? date(t) === today : deadline === "Atrasadas" ? date(t) < today && status !== 2 : date(t) > today)),
          );
          return (
            <section key={name} data-column={status} className={drag?.status === status ? "target" : ""}>
              <h2>
                {tr(name)} <small>{list.length}</small>
              </h2>
              {list.map((t, i) => (
                <article key={t.id} data-task={t.id} className={drag?.before === t.id ? "insert" : drag?.id === t.id ? "moving" : ""}>
                  <button
                    type="button"
                    className="vt-grip"
                    aria-label={`Mover ${t.title} com setas`}
                    {...dragHandlers(t.id, true)}
                    onKeyDown={(e) => {
                      if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) return;
                      e.preventDefault();
                      if (e.key === "ArrowUp" && i > 0) commit(reorder(tasks, t.id, status, list[i - 1].id));
                      if (e.key === "ArrowDown" && i < list.length - 1) commit(reorder(tasks, t.id, status, list[i + 2]?.id));
                      if (e.key === "ArrowLeft" && position > 0) commit(reorder(tasks, t.id, order[position - 1]));
                      if (e.key === "ArrowRight" && position < 3) commit(reorder(tasks, t.id, order[position + 1]));
                    }}
                  >
                    <GripVertical />
                  </button>
                  <button
                    type="button"
                    className="vt-card"
                    {...dragHandlers(t.id)}
                    onClick={(e) => {
                      if (!e.detail || !moved.current) edit(t);
                      moved.current = false;
                    }}
                  >
                    <span className={`priority p${t.priority}`}>{tr(priorities[t.priority])}</span>
                    <b>{t.title}</b>
                    {allDates && <small>{t.sourceBoard || "Meu quadro"}</small>}
                    {t.description && <p>{t.description}</p>}
                    <span className="pos">{t.category || "Sem categoria"}</span>
                    <small>
                      <span className={date(t) < today && status !== 2 ? "neg" : ""}>
                        {date(t) < today && status !== 2 ? "Atrasada · " : ""}
                        {date(t).split("-").reverse().join("/")}
                      </span>{" "}
                      {t.items.length > 0 && ` · ${t.items.filter((v) => v.done).length}/${t.items.length} itens`}{" "}
                      {status === 2 && (
                        <span className="done-icon">
                          <Check /> 100%
                        </span>
                      )}
                    </small>
                    {!!t.items.length && <progress value={progress(t)} max={100} />}
                  </button>
                </article>
              ))}
              <button
                type="button"
                className={`vt-add ${drag?.status === status && !drag.before ? "insert" : ""}`}
                onClick={() => edit({ id: "", title: "", status, items: [], priority: 1, day: 1 })}
              >
                <Plus />
                {tr("Adicionar atividade")}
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
          initial={editing.id ? date(editing) : allDates ? today : ""}
          close={() => edit(null)}
          remove={() => commit(tasks.filter((t) => t.id !== editing.id))}
          save={saveTask}
        />
      )}
    </>
  );
}
