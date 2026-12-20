export const columns = ["A fazer", "Em andamento", "Concluídas", "Em revisão"];
export const priorities = ["Baixa", "Média", "Alta"];
export type Task = {
  attachments?: { id: string; name: string; url: string }[];
  id: string;
  title: string;
  day: number;
  description?: string;
  category?: string;
  status: number;
  priority: number;
  items: { id?: string; title: string; done: boolean }[];
};
export function seed(legacy: unknown): Task[] {
  return [
    "Conferir fatura do cartão",
    "Revisar orçamento mensal",
    "Organizar comprovantes",
    "Agendar pagamento da internet",
    "Fechar relatório do mês",
    "Conferir assinaturas",
  ].map((title, i) => {
    const status = Array.isArray(legacy) && [0, 1, 2].includes(legacy[i]) ? legacy[i] : [2, 2, 1, 0, 0, 0][i];
    return {
      id: String(i),
      title,
      status,
      day: [5, 10, 15, 19, 27, 28][i],
      priority: [2, 1, 0, 2, 1, 0][i],
      items: i === 2 ? ["Separar recibos", "Digitalizar notas"].map((title, j) => ({ title, done: status === 2 || (status === 1 && j === 0) })) : [],
    };
  });
}
export function progress(t: Task) {
  return t.status === 2 ? 100 : t.items.length ? Math.floor((t.items.filter((i) => i.done).length * 100) / t.items.length) : 0;
}
export function setStatus(t: Task, status: number) {
  return { ...t, status, items: t.items.map((i, index) => ({ ...i, done: status === 2 || ((t.status !== 2 || index > 0) && i.done) })) };
}
export function reorder(tasks: Task[], id: string, status: number, before?: string) {
  const task = tasks.find((t) => t.id === id);
  if (!task || id === before) return tasks;
  const rest = tasks.filter((t) => t.id !== id);
  const target = rest.findIndex((t) => t.id === before);
  rest.splice(target < 0 ? rest.length : target, 0, setStatus(task, status));
  return rest;
}

export const order = [0, 1, 3, 2];
