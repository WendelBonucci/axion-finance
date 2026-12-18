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

const title = "Valtrenza | Controle financeiro pessoal";
const description = "Organize suas finanças por banco, acompanhe receitas e despesas, controle contas a pagar e a receber e planeje suas tarefas no Valtrenza.";
const image = "/valtrenza-social.png";

export const metadata: Metadata = {
  metadataBase: new URL("https://valtrenza.vercel.app"),
  title: { default: title, template: "%s | Valtrenza" },
  description,
  applicationName: "Valtrenza",
  authors: [{ name: "Wendell Bonucci" }],
  creator: "Wendell Bonucci",
  publisher: "Valtrenza",
  category: "finance",
  formatDetection: { email: false, address: false, telephone: false },
  alternates: { canonical: "/" },
  icons: { apple: "/apple-touch-icon.png" },
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "Valtrenza",
    url: "/",
    title,
    description,
    images: [{ url: image, width: 1200, height: 630, alt: "Valtrenza | Controle financeiro pessoal" }],
  },
  twitter: { card: "summary_large_image", title, description, images: [image] },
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