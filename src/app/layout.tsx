import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  style: ["normal", "italic"],
  display: "swap",
});

const title = "Axion | Controle financeiro pessoal";
const description = "Organize suas finanças por banco, acompanhe receitas e despesas, controle contas a pagar e a receber e planeje suas tarefas no Axion.";
const image = "/axion-social";

export const metadata: Metadata = {
  metadataBase: new URL("https://valtrenza.vercel.app"),
  title: { default: title, template: "%s | Axion" },
  description,
  applicationName: "Axion",
  authors: [{ name: "Wendell Bonucci" }],
  creator: "Wendell Bonucci",
  publisher: "Axion",
  category: "finance",
  formatDetection: { email: false, address: false, telephone: false },
  alternates: { canonical: "/" },
  icons: { apple: "/icon.svg" },
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "Axion",
    url: "/",
    title,
    description,
    images: [{ url: image, width: 1200, height: 630, alt: "Axion | Controle financeiro pessoal" }],
  },
  twitter: { card: "summary_large_image", title, description, images: [image] },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html suppressHydrationWarning lang="pt-BR" className={`${poppins.variable} dark h-full antialiased`}>
      <head>
        <script>{`try { document.documentElement.classList.toggle("dark", localStorage.getItem("vt-theme") !== "light") } catch {}`}</script>
      </head>
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
