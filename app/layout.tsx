import type { Metadata, Viewport } from "next";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/space-grotesk";
import Motion from "@/components/Motion";
import TopNav from "@/components/TopNav";
import { Toaster } from "@/components/ui";
import { BRAND } from "@/lib/brand";
import "./globals.css";

export const metadata: Metadata = {
  title: `${BRAND.name} · ${BRAND.tagline}`,
  description: "Check-in, attendance calendar, generated workout and nutrition plans, and live trainer and owner dashboards.",
};

export const viewport: Viewport = { themeColor: "#FAF6EE", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" >
      <body className="min-h-screen font-body">
        <TopNav />
        <main className="mx-auto max-w-[1240px] px-4 pb-24 pt-6">{children}</main>
        <Toaster />
        <Motion />
      </body>
    </html>
  );
}
