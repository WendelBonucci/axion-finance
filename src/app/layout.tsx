import type { Metadata } from "next";
import { Inter, Lora, Manrope, Montserrat, Nunito, Poppins, Roboto } from "next/font/google";
import { description, site, title } from "@/config/site";
import "./globals.css";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  style: ["normal", "italic"],
  display: "swap",
});

const f1 = Inter({ subsets: ["latin"], variable: "--face-1", display: "swap", preload: false });
const f2 = Roboto({ subsets: ["latin"], variable: "--face-2", display: "swap", preload: false });
const f3 = Manrope({ subsets: ["latin"], variable: "--face-3", display: "swap", preload: false });
const f4 = Montserrat({ subsets: ["latin"], variable: "--face-4", display: "swap", preload: false });
const f5 = Nunito({ subsets: ["latin"], variable: "--face-5", display: "swap", preload: false });
const f6 = Lora({ subsets: ["latin"], variable: "--face-6", display: "swap", preload: false });
const image = "/axion-social";

export const metadata: Metadata = {
  metadataBase: site,
  title: { default: title, template: "%s | Axion" },
  description,
  applicationName: "Axion Finance",
  authors: [{ name: "Wendell Bonucci" }],
  creator: "Wendell Bonucci",
  publisher: "Axion",
  category: "finance",
  formatDetection: { email: false, address: false, telephone: false },
  alternates: { canonical: "/" },
  icons: { apple: "/icon.svg" },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "Axion Finance",
    url: "/",
    title,
    description,
    images: [{ url: image, width: 1200, height: 630, alt: title }],
  },
  twitter: { card: "summary_large_image", title, description, images: [image] },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      suppressHydrationWarning
      lang="pt-BR"
      className={`${poppins.variable} ${f1.variable} ${f2.variable} ${f3.variable} ${f4.variable} ${f5.variable} ${f6.variable} dark h-full antialiased`}
    >
      <head>
        <script>{`try { const font=localStorage.getItem("ax-font");if(/^[0-6]$/.test(font))document.documentElement.dataset.font=font;document.documentElement.classList.toggle("dark", localStorage.getItem("vt-theme") !== "light") } catch {}`}</script>
      </head>
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
