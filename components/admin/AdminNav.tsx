"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const PAGES = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/members", label: "Members" },
  { href: "/admin/payments", label: "Payments" },
  { href: "/admin/renewals", label: "Renewals" },
  { href: "/admin/attendance", label: "Attendance" },
];

export default function AdminNav() {
  const path = (usePathname() || "").replace(/\/$/, "");
  return (
    <nav className="tabs mb-6 w-fit" aria-label="Gym admin pages">
      {PAGES.map((p) => (
        <Link key={p.href} href={p.href} className="tab inline-flex items-center" aria-selected={path === p.href} aria-current={path === p.href ? "page" : undefined}>
          {p.label}
        </Link>
      ))}
    </nav>
  );
}
