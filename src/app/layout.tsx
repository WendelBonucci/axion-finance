import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import { description, site, title } from "./site";
import "./globals.css";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  style: ["normal", "italic"],
  display: "swap",
});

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
    <html suppressHydrationWarning lang="pt-BR" className={`${poppins.variable} dark h-full antialiased`}>
      <head>
        <script>{`try { document.documentElement.classList.toggle("dark", localStorage.getItem("vt-theme") !== "light") } catch {}`}</script>
      </head>
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
