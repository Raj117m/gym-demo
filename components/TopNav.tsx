"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { BRAND } from "@/lib/brand";
import { resetDemo } from "@/lib/store";
import { toast } from "./ui";

const ROLES = [
  { href: "/admin", label: "Admin", who: "Front desk · gym admin", hint: "Members, payments and receipts, renewals and WhatsApp reminders, attendance." },
  { href: "/member", label: "Member", who: "Karan Mehta · regular member, 5 months in", hint: "Check in, log sets, see the calendar, get a nutrition plan." },
  { href: "/beginner", label: "Beginner", who: "Riya Patel · joined today", hint: "Answer five questions and get a plan built around the answers." },
  { href: "/trainer", label: "Trainer", who: "Coach Vikrant Shah · your clients", hint: "Every client's attendance, sets and progress. Message them." },
  { href: "/owner", label: "Owner", who: "Owner · whole gym", hint: "Footfall, revenue, churn risk, trainers and sign-ups." },
] as const;

function Nav() {
  const pathname = usePathname();
  const search = useSearchParams();
  const from = search.get("from");
  const active = pathname.startsWith("/client") ? (from === "owner" ? "/owner" : "/trainer") : pathname;
  const current = ROLES.find((r) => active.startsWith(r.href));

  return (
    <header className="sticky top-0 z-40">
      <div className="topbar">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2.5">
          <Link href="/admin" className="flex items-center gap-3" aria-label={`${BRAND.name} home`}>
            <span id="logo-slot" className="block h-[44px] w-[44px]" aria-hidden />
            <span className="brand">{BRAND.name}</span>
            <span className="kicker hidden sm:inline">{BRAND.tagline}</span>
          </Link>
          <nav className="pill-bar order-3 w-full sm:order-none sm:ml-auto sm:w-auto" aria-label="Demo roles">
            {ROLES.map((r) => (
              <Link key={r.href} href={r.href} aria-current={active.startsWith(r.href) ? "page" : undefined} className="pill-tab">
                {r.label}
              </Link>
            ))}
          </nav>
          <button
            className="btn btn-sm"
            onClick={() => {
              resetDemo();
              toast("Demo reset. Back to the starting data.");
            }}
          >
            Reset demo
          </button>
        </div>
      </div>
      {current && (
        <div className="viewing">
          <div className="mx-auto flex max-w-[1240px] flex-wrap items-baseline gap-x-4 gap-y-0.5 px-4 py-2 text-[13px]">
            <span className="kicker !text-ink">Viewing as</span>
            <span className="font-bold">{current.who}</span>
            <span className="hidden text-ink-2 sm:inline">{current.hint}</span>
          </div>
        </div>
      )}
    </header>
  );
}

export default function TopNav() {
  return (
    <Suspense fallback={<div className="h-[60px]" />}>
      <Nav />
    </Suspense>
  );
}
