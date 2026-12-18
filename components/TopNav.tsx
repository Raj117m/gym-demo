"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BRAND } from "@/lib/brand";
import { resetDemo } from "@/lib/store";
import { signOut, useSessionPhone } from "@/lib/auth";
import { toast } from "./ui";

// Two shells that never link to each other: owner pages, and the member app.
export default function TopNav() {
  const pathname = usePathname() || "";
  const phone = useSessionPhone();
  const owner = pathname.startsWith("/owner") || pathname.startsWith("/client");
  const member = pathname.startsWith("/member") || pathname.startsWith("/scan");
  const home = owner ? "/owner" : member ? "/member" : "/";

  return (
    <header className="sticky top-0 z-40">
      <div className="topbar">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2.5">
          <Link href={home} className="flex items-center gap-3" aria-label={`${BRAND.name} home`}>
            <span id="logo-slot" className="block h-[44px] w-[44px]" aria-hidden />
            <span className="brand">{BRAND.name}</span>
            <span className="kicker hidden sm:inline">{owner ? "Owner console" : member ? "Member app" : BRAND.tagline}</span>
          </Link>
          <div className="ml-auto flex items-center gap-2">
            {member && phone && (
              <button
                className="btn btn-sm"
                onClick={() => {
                  signOut();
                  toast("Signed out of this phone.");
                }}
              >
                Sign out
              </button>
            )}
            {!member && (
              <button
                className="btn btn-sm"
                onClick={() => {
                  resetDemo();
                  signOut();
                  toast("Demo reset. Back to the starting data.");
                }}
              >
                Reset demo
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
