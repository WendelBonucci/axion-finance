import Dashboard from "./Dashboard";

export const metadata = {
	title: "Visão geral",
	robots: { index: false, follow: false },
	alternates: { canonical: "/home" },
};

export default function HomePage() {
  return <Dashboard />;
}
