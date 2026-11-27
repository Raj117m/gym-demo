import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Plus_Jakarta_Sans, Space_Grotesk } from "next/font/google";
import Motion from "@/components/Motion";
import TopNav from "@/components/TopNav";
import { Toaster } from "@/components/ui";
import { BRAND } from "@/lib/brand";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], weight: ["700", "800"], variable: "--font-display", display: "swap" });
const body = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-body", display: "swap" });
const num = Space_Grotesk({ subsets: ["latin"], weight: ["500", "700"], variable: "--font-num", display: "swap" });

export const metadata: Metadata = {
  title: `${BRAND.name} · ${BRAND.tagline}`,
  description: "Check-in, attendance calendar, generated workout and nutrition plans, and live trainer and owner dashboards.",
};

export const viewport: Viewport = { themeColor: "#FAF6EE", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${num.variable}`}>
      <body className="min-h-screen font-body">
        <TopNav />
        <main className="mx-auto max-w-[1240px] px-4 pb-24 pt-6">{children}</main>
        <Toaster />
        <Motion />
      </body>
    </html>
  );
}
