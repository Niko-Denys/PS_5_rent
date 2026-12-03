import type { Metadata, Viewport } from "next";
import "@fontsource-variable/unbounded";
import "@fontsource-variable/manrope";
import "./globals.css";

export const metadata: Metadata = {
  title: "Оренда PlayStation 5 у Києві — PS5 + GTA 6 + PS Plus Deluxe",
  description:
    "Прокат PS5 у Києві подобово: 2 геймпади DualSense, PS Plus Deluxe (400+ ігор) та GTA 6. Застава без великих грошей, самовивіз з Печерського району або доставка таксі.",
  icons: { icon: "/favicon.svg" },
  keywords: ["оренда PS5 Київ", "прокат PlayStation 5", "PS5 напрокат", "оренда приставки", "GTA 6 PS5"],
  openGraph: {
    title: "Оренда PlayStation 5 у Києві — грай вже сьогодні",
    description: "PS5 + 2 DualSense + PS Plus Deluxe + GTA 6. Оренда від 1 доби, самовивіз або доставка.",
    locale: "uk_UA",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#05070D",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uk">
      <body className="min-h-screen overflow-x-hidden pb-24 md:pb-0">{children}</body>
    </html>
  );
}
