"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import QRSheet from "@/components/QRSheet";

const MAIN = [
  { href: "/owner", label: "Today" },
  { href: "/owner/members", label: "Members" },
  { href: "/owner/payments", label: "Payments" },
  { href: "/owner/attendance", label: "Attendance" },
];
const MORE = [
  { href: "/owner/renewals", label: "Renewals", sub: "Who is due, offers, packages" },
  { href: "/owner/insights", label: "Insights", sub: "Footfall, churn, revenue charts" },
  { href: "/owner/trainers", label: "Trainers", sub: "Each trainer's clients" },
];

export default function OwnerNav() {
  const path = (usePathname() || "").replace(/\/$/, "");
  const [qr, setQr] = useState(false);
  const [more, setMore] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const current = MORE.find((p) => p.href === path);

  useEffect(() => {
    if (!more) return;
    const outside = (ev: MouseEvent) => {
      if (box.current && !box.current.contains(ev.target as Node)) setMore(false);
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.code === "Escape") setMore(false);
    };
    document.addEventListener("mousedown", outside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", outside);
      document.removeEventListener("keydown", onKey);
    };
  }, [more]);

  const tab = "tab inline-flex items-center !px-3 sm:!px-[18px]";

  return (
    <div ref={box} className="relative z-30 mb-6 flex flex-wrap items-center gap-3">
      <nav className="tabs w-fit max-w-full" aria-label="Owner pages">
        {MAIN.map((p) => (
          <Link key={p.href} href={p.href} className={tab} aria-selected={path === p.href} aria-current={path === p.href ? "page" : undefined}>
            {p.label}
          </Link>
        ))}
        <button className={tab} aria-selected={!!current} aria-expanded={more} aria-haspopup="menu" onClick={() => setMore((m) => !m)}>
          {current ? current.label : "More"} {more ? "▴" : "▾"}
        </button>
      </nav>
      <button className="btn btn-sm sm:ml-auto" onClick={() => setQr(true)}>Door QR</button>
      {more && (
        <div role="menu" className="panel absolute left-0 top-[58px] z-50 w-[min(300px,100%)] !p-2">
          {MORE.map((p) => (
            <Link
              key={p.href}
              href={p.href}
              role="menuitem"
              onClick={() => setMore(false)}
              className={`block rounded-sm px-3 py-2.5 hover:bg-card ${path === p.href ? "bg-card" : ""}`}
            >
              <div className="font-bold">{p.label}</div>
              <div className="text-[12px] text-ink-3">{p.sub}</div>
            </Link>
          ))}
        </div>
      )}
      {qr && <QRSheet onClose={() => setQr(false)} />}
    </div>
  );
}
