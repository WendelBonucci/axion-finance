export type Goal = { id: string; name: string; target: number; monthly: number; initial: number; moves: { id: string; date: string; cents: number }[] };
export function progress(goal: Goal) {
  const saved = goal.moves.reduce((a, m) => a + m.cents, goal.initial);
  const left = Math.max(0, goal.target - saved);
  const percent = Math.min(100, Math.floor((100 * saved) / goal.target));
  return { saved, left, percent, months: left === 0 ? 0 : goal.monthly ? Math.ceil(left / goal.monthly) : null };
}
