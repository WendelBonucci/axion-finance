import TasksScreen from "@/features/tarefas/TasksScreen";

export const metadata = { title: "Tarefas", robots: { index: false, follow: false }, alternates: { canonical: "/tarefas" } };

export default function TasksPage() {
  return <TasksScreen />;
}
