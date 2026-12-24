import { Plus, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import CalendarField from "@/components/ui/CalendarField";
import { useLanguage } from "@/i18n/language";
import { compressImage } from "@/lib/compressImage";
import { columns, order, priorities, progress, setStatus, type Task } from "./model";
export default function TaskEditor({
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
        Anexos · PDF até 100 KB ou JPG/PNG até 5 MB · imagens grandes serão reduzidas
        <input
          type="file"
          accept=".pdf,.png,.jpg,.jpeg"
          disabled={loading}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            const pdf = file.type === "application/pdf";
            if (file.size > (pdf ? 100000 : 5242880) || !["application/pdf", "image/png", "image/jpeg"].includes(file.type))
              return report("Escolha PDF até 100 KB ou JPG/PNG até 5 MB.");
            wait(true);
            report("");
            try {
              const blob = file.size <= 100000 ? file : await compressImage(file, 100000);
              const url = await new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(String(reader.result));
                reader.onerror = reject;
                reader.readAsDataURL(blob);
              });
              const name = blob === file ? file.name : file.name.replace(/\.[^.]+$/, "") + ".jpg";
              set((old) => ({ ...old, attachments: [...(old.attachments ?? []), { id: crypto.randomUUID(), name, url }] }));
            } catch {
              report("Não foi possível preparar o anexo. Tente um arquivo menor.");
            } finally {
              wait(false);
            }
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
