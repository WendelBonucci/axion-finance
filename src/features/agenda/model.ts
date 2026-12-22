export type EventItem = {
  id: string;
  title: string;
  kind: "reminder" | "meeting";
  starts: string;
  notes: string;
  done: boolean;
  alert?: { receipt: string; email: string; minutes: number };
};
export const key = "ax-agenda";
export const offsets = [0, 15, 30, 60, 1440, 10080];
export const dayKey = (date: Date) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
export const alertTime = (starts: string, minutes: number) => Date.parse(starts) - minutes * 60000;
export const canSchedule = (time: number, now: number) => time > now && time - now <= 30 * 86400000;
export function monthDays(month: Date, week: 0 | 1 = 0) {
  const year = month.getFullYear(),
    m = month.getMonth();
  const first = (new Date(year, m, 1).getDay() + 7 - week) % 7;
  const count = new Date(year, m + 1, 0).getDate();
  return Array.from({ length: Math.ceil((first + count) / 7) * 7 }, (_, i) => new Date(year, m, i + 1 - first));
}

export function weekBounds(anchor: string, first: 0 | 1) {
  const date = new Date(`${anchor}T12:00`);
  date.setDate(date.getDate() - ((date.getDay() + 7 - first) % 7));
  const start = dayKey(date);
  date.setDate(date.getDate() + 6);
  return { start, end: dayKey(date) };
}
