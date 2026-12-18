import Dashboard from "../home/Dashboard";

export const metadata = {
	title: "Tarefas",
	robots: { index: false, follow: false },
	alternates: { canonical: "/tarefas" },
};

export default function TasksPage() {
  return <Dashboard board />;
}
