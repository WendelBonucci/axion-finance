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

const title = "Valtrenza | Gestão e Inteligência Financeira";

const description =
  "Valtrenza é uma plataforma de gestão financeira desenvolvida para simplificar o controle de receitas, despesas, orçamento, metas e planejamento financeiro, proporcionando organização e inteligência para suas decisões.";

export const metadata: Metadata = {
  title: {
    default: title,
    template: "%s | Valtrenza",
  },

  description,

  applicationName: "Valtrenza",

  keywords: [
    "Valtrenza",
    "Gestão financeira",
    "Inteligência financeira",
    "Finanças pessoais",
    "Educação financeira",
    "Planejamento financeiro",
    "Controle financeiro",
    "Controle de despesas",
    "Controle de receitas",
    "Orçamento pessoal",
    "Metas financeiras",
    "Tecnologia financeira",
    "Organização financeira",
    "Software financeiro",
    "Sistema financeiro",
    "Fintech",
  ],

  authors: [{ name: "Wendell Bonucci", },],
  creator: "Wendell Bonucci",
  publisher: "Valtrenza",
  category: "Finance",
  classification: "Financial Management Software",

  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },

  robots: {
    index: false,
    follow: false,
  },

  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "Valtrenza",
    title,
    description,
  },

  twitter: {
    card: "summary_large_image",
    title,
    description,
  },
};

export default function RootLayout({
  children,
}: LayoutProps<"/">) {
  return (
    <html suppressHydrationWarning lang="pt-BR" className={`${poppins.variable} dark h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `try { document.documentElement.classList.toggle("dark", localStorage.getItem("vt-theme") !== "light") } catch {}` }} />
      </head>
      <body className="min-h-full flex flex-col font-sans">
        {children}
      </body>
    </html>
  );
}