import Dashboard from "../home/Dashboard";
export const metadata = {
	title: "Câmbio",
	robots: { index: false, follow: false },
	alternates: { canonical: "/cambio" },
};
export default function Page() {
	return <Dashboard exchange />;
}
