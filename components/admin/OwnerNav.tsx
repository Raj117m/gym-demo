"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import QRSheet from "@/components/QRSheet";

const MAIN = [
  { href: "/owner", label: "Today" },
  { href: "/owner/members", label: "Members" },
  { href: "/owner/payments", label: "Payments" },
  { href: "/owner/attendance", label: "Attendance" },
];
const MORE = [
  { href: "/owner/renewals", label: "Renewals" },
  { href: "/owner/insights", label: "Insights" },
  { href: "/owner/trainers", label: "Trainers" },
];

export default function OwnerNav() {
  const path = (usePathname() || "").replace(/\/$/, "");
  const [qr, setQr] = useState(false);
  const inMore = MORE.some((p) => p.href === path);
  const [more, setMore] = useState(inMore);
  return (
    <div className="mb-6 grid gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <nav className="tabs w-fit max-w-full overflow-x-auto" aria-label="Owner pages">
          {MAIN.map((p) => (
            <Link key={p.href} href={p.href} className="tab inline-flex items-center" aria-selected={path === p.href} aria-current={path === p.href ? "page" : undefined}>{p.label}</Link>
          ))}
          <button className="tab inline-flex items-center" aria-expanded={more} onClick={() => setMore((m) => !m)}>More {more ? "▴" : "▾"}</button>
        </nav>
        <button className="btn btn-sm sm:ml-auto" onClick={() => setQr(true)}>Door QR</button>
      </div>
      {more && (
        <nav className="flex flex-wrap gap-2" aria-label="More owner pages">
          {MORE.map((p) => (
            <Link key={p.href} href={p.href} className="chip" aria-pressed={path === p.href}>{p.label}</Link>
          ))}
        </nav>
      )}
      {qr && <QRSheet onClose={() => setQr(false)} />}
    </div>
  );
}
