import { dayKey } from "../agenda/model";
import type { Profile } from "../configuracoes/profile";
import { type Entry, period, realized } from "../financeiro/domain/ledger";
import { type Goal, progress } from "../objetivos/model";
import { progress as completion, type Task } from "../tarefas/model";

export function digest(store: { keys: () => string[]; getItem: (key: string) => string | null }, alerts: Profile["alerts"], now: Date) {
  const today = dayKey(now);
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7), 12);
  const week = dayKey(start);
  if (store.getItem("ax-last-digest") === JSON.stringify(week)) return null;
  const read = (key: string) => JSON.parse(store.getItem(key) ?? "[]");
  let goals = 0,
    tasks = 0;
  if (alerts.goals) {
    for (const item of read("ax-goals") as Goal[]) {
      const { percent } = progress(item);
      if (percent >= 90 && percent < 100) goals++;
    }
  }
  if (alerts.tasks) {
    for (const key of store.keys()) {
      const match = /^vt-board-(\d+)(?:-extra-.+)?$/.exec(key);
      if (!match) continue;
      for (const task of read(key) as Task[]) {
        if (task.day > 0 && `${period(+match[1])}-${String(task.day).padStart(2, "0")}` < today && completion(task) < 100) tasks++;
      }
    }
  }
  let movements: number | undefined;
  if (alerts.weekly) {
    const raw = read("valtrenza-ledger-v1");
    start.setDate(start.getDate() - 7);
    const previous = dayKey(start);
    movements = realized((Array.isArray(raw) ? raw : raw.entries) as Entry[]).filter((e) => !e.transfer && e.date >= previous && e.date < week).length;
  }
  return tasks || goals || alerts.weekly ? { week, tasks, goals, movements } : null;
}
