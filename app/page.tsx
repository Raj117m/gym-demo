import Link from "next/link";
import { BRAND } from "@/lib/brand";

// Two separate doors: one link for members, one for the owner.
export default function Home() {
  return (
    <div className="mx-auto grid max-w-3xl gap-5 pt-4 sm:pt-10">
      <div>
        <div className="kicker">{BRAND.tagline}</div>
        <h1 className="display mt-1 text-[40px] sm:text-[52px]">{BRAND.name}</h1>
        <p className="muted mt-2 max-w-xl text-[16px]">Two separate links, one for each side of the gym. Send members the first, keep the second for yourself.</p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <section className="panel panel-pad flex flex-col">
          <div className="kicker">Members only</div>
          <h2 className="display mt-1 text-[26px]">Member app</h2>
          <p className="muted mt-2 flex-1 text-[15px]">Sign in with a mobile number. Plan, attendance, payments and receipts. The door QR opens this page.</p>
          <Link href="/member" className="btn btn-primary btn-xl mt-4">Open member link</Link>
          <p className="mono mt-2 text-[12px] text-ink-3">/member</p>
        </section>
        <section className="panel panel-pad flex flex-col">
          <div className="kicker">Owner only</div>
          <h2 className="display mt-1 text-[26px]">Owner console</h2>
          <p className="muted mt-2 flex-1 text-[15px]">Dashboard, member admission, payments and receipts, renewals, attendance, insights and trainers.</p>
          <Link href="/owner" className="btn btn-xl mt-4">Open owner link</Link>
          <p className="mono mt-2 text-[12px] text-ink-3">/owner</p>
        </section>
      </div>
    </div>
  );
}
