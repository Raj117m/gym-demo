"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import QRSheet from "@/components/QRSheet";

const PAGES = [
  { href: "/owner", label: "Dashboard" },
  { href: "/owner/members", label: "Members" },
  { href: "/owner/payments", label: "Payments" },
  { href: "/owner/renewals", label: "Renewals" },
  { href: "/owner/attendance", label: "Attendance" },
  { href: "/owner/insights", label: "Insights" },
  { href: "/owner/trainers", label: "Trainers" },
];

export default function OwnerNav() {
  const path = (usePathname() || "").replace(/\/$/, "");
  const [qr, setQr] = useState(false);
  return (
    <div className="mb-6 flex flex-wrap items-center gap-3">
      <nav className="tabs w-fit max-w-full overflow-x-auto" aria-label="Owner pages">
        {PAGES.map((p) => (
          <Link key={p.href} href={p.href} className="tab inline-flex items-center" aria-selected={path === p.href} aria-current={path === p.href ? "page" : undefined}>
            {p.label}
          </Link>
        ))}
      </nav>
      <button className="btn btn-sm sm:ml-auto" onClick={() => setQr(true)}>Door QR</button>
      {qr && <QRSheet onClose={() => setQr(false)} />}
    </div>
  );
}
