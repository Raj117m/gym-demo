"use client";
import { useMemo, useState } from "react";
import { METHODS, inMonth, pendingText, receiptText, type Method } from "@/lib/gym";
import { MONTHS_LONG, fmtDayShort, fmtINR, fmtTime } from "@/lib/dates";
import { Empty, PageSkeleton, Panel, Stat } from "../ui";
import { PayDialog, ReceiptDialog, WaButton, useAdmin } from "./shared";

type Range = "all" | "this" | "last";

export default function PaymentsPage() {
  const a = useAdmin();
  const [q, setQ] = useState("");
  const [method, setMethod] = useState<Method | "all">("all");
  const [range, setRange] = useState<Range>("all");
  const [status, setStatus] = useState<"all" | "partial">("all");
  const [limit, setLimit] = useState(30);
  const [paying, setPaying] = useState<string | null | false>(false);
  const [receiptId, setReceiptId] = useState<string | null>(null);

  const list = useMemo(() => {
    if (!a) return [];
    const s = q.trim().toLowerCase();
    const now = a.ctx.now;
    const lastMonth = new Date(new Date(now).getFullYear(), new Date(now).getMonth() - 1, 15).getTime();
    return a.v.payments.filter((p) =>
      (method === "all" || p.method === method) &&
      (range === "all" || (range === "this" ? inMonth(p.date, now) : inMonth(p.date, lastMonth))) &&
      (status === "all" || !p.settled) &&
      (!s || p.name.toLowerCase().includes(s) || p.memberNo.toLowerCase().includes(s) || p.receiptNo.toLowerCase().includes(s)),
    );
  }, [a, q, method, range, status]);

  if (!a) return <PageSkeleton />;
  const { ctx, v } = a;
  const now = new Date(ctx.now);
  const monthName = MONTHS_LONG[now.getMonth()];
  const byMethod = METHODS.map((m) => ({ m, n: v.payments.filter((p) => inMonth(p.date, ctx.now) && p.method === m).reduce((x, p) => x + p.amount, 0) }));
  const pendingRows = v.rows.filter((r) => r.balance > 0).sort((x, y) => y.balance - x.balance);
  const total = list.reduce((x, p) => x + p.amount, 0);

  return (
    <div className="grid gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div><div className="kicker">Page 2 · Payments and receipts</div><h1 className="display text-[40px] sm:text-[52px]">Payments</h1></div>
        <button className="btn btn-primary" onClick={() => setPaying(null)}>Record payment</button>
      </header>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Payment totals">
        <Stat label={`Collected, ${monthName}`} value={fmtINR(v.monthRevenue)} tone="green" sub={byMethod.map((b) => `${b.m} ${fmtINR(b.n)}`).join(" · ")} />
        <Stat label="Collected today" value={fmtINR(v.todayRevenue)} sub={`${v.payments.filter((p) => p.date >= v.today).length} receipts today`} />
        <Stat label="Pending balance" value={fmtINR(v.pending)} tone={v.pending > 0 ? "red" : "green"} sub={`${v.pendingCount} member${v.pendingCount === 1 ? "" : "s"}`} />
        <Stat label="Receipts made" value={v.payments.length} sub="All time" />
      </section>

      {pendingRows.length > 0 && (
        <Panel title="Pending payments" kicker="Partial or not yet paid" flush>
          <div className="table-wrap">
            <table className="log-table">
              <thead><tr><th>Member</th><th>Package</th><th className="text-right">Price</th><th className="text-right">Paid</th><th className="text-right">Pending</th><th /></tr></thead>
              <tbody>
                {pendingRows.slice(0, 8).map((r) => (
                  <tr key={r.m.id}>
                    <td><b>{r.m.name}</b> <span className="mono text-[12px] text-ink-3">{r.profile.memberNo}</span></td>
                    <td>{r.cycle.tier}</td>
                    <td className="mono text-right">{fmtINR(r.cycle.price)}</td>
                    <td className="mono text-right">{fmtINR(r.paid)}</td>
                    <td className="mono text-right font-bold text-red">{fmtINR(r.balance)}</td>
                    <td className="whitespace-nowrap text-right">
                      <div className="flex justify-end gap-2">
                        <WaButton phone={r.profile.phone} text={pendingText(r)} kind="pending" memberId={r.m.id} label="Remind" />
                        <button className="btn btn-sm btn-primary" onClick={() => setPaying(r.m.id)}>Collect</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {pendingRows.length > 8 && <div className="border-t-[1.5px] border-dashed border-line-strong px-5 py-3 text-[13px] text-ink-2">+{pendingRows.length - 8} more. Open Renewals to remind everyone.</div>}
        </Panel>
      )}

      <Panel title="Payment history" kicker={`${list.length} payment${list.length === 1 ? "" : "s"} · ${fmtINR(total)}`} flush>
        <div className="flex flex-wrap items-center gap-3 border-b-[1.5px] border-dashed border-line-strong p-4">
          <input className="input !w-full sm:!w-72" type="search" placeholder="Search member, ID or receipt no" value={q} onChange={(e) => { setQ(e.target.value); setLimit(30); }} aria-label="Search payments" />
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filters">
            {([["all", "All time"], ["this", "This month"], ["last", "Last month"]] as [Range, string][]).map(([k, l]) => <button key={k} className="chip" aria-pressed={range === k} onClick={() => setRange(k)}>{l}</button>)}
            <span className="mx-1 hidden w-px bg-line-strong sm:block" />
            {(["all", ...METHODS] as (Method | "all")[]).map((m) => <button key={m} className="chip" aria-pressed={method === m} onClick={() => setMethod(m)}>{m === "all" ? "Any method" : m}</button>)}
            <button className="chip" aria-pressed={status === "partial"} onClick={() => setStatus(status === "all" ? "partial" : "all")}>Partial only</button>
          </div>
        </div>
        {list.length === 0 ? (
          <div className="p-5"><Empty title="No payments match" body="Change the filters or search." /></div>
        ) : (
          <div className="table-wrap">
            <table className="log-table">
              <thead><tr><th>Receipt</th><th>Date</th><th>Member</th><th>Method</th><th className="text-right">Amount</th><th>Type</th><th className="text-right">Balance</th><th /></tr></thead>
              <tbody>
                {list.slice(0, limit).map((p) => (
                  <tr key={p.id}>
                    <td className="mono whitespace-nowrap">{p.receiptNo}</td>
                    <td className="whitespace-nowrap">{fmtDayShort(p.date)} <span className="text-[12px] text-ink-3">{fmtTime(p.date)}</span></td>
                    <td><button className="text-left font-semibold underline-offset-2 hover:underline" onClick={() => setQ(p.memberNo)}>{p.name}</button> <span className="mono text-[12px] text-ink-3">{p.memberNo}</span></td>
                    <td>{p.method}</td>
                    <td className="mono text-right font-bold">{fmtINR(p.amount)}</td>
                    <td>{p.settled ? <span className="tag tag-green">Full</span> : <span className="tag tag-yellow">Partial</span>}</td>
                    <td className={`mono text-right ${p.balanceAfter > 0 ? "text-red" : "text-ink-3"}`}>{fmtINR(p.balanceAfter)}</td>
                    <td className="whitespace-nowrap text-right">
                      <div className="flex justify-end gap-2">
                        <button className="btn btn-sm" onClick={() => setReceiptId(p.id)}>Receipt</button>
                        <WaButton phone={p.phone} text={receiptText(p)} kind="receipt" memberId={p.memberId} label="Share" />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {list.length > limit && <div className="border-t-[1.5px] border-dashed border-line-strong p-4 text-center"><button className="btn btn-sm" onClick={() => setLimit(limit + 40)}>Show more ({list.length - limit} left)</button></div>}
      </Panel>

      {paying !== false && <PayDialog v={v} ctx={ctx} memberId={paying ?? undefined} onClose={() => setPaying(false)} onSaved={(pid) => { setPaying(false); setReceiptId(pid); }} />}
      {receiptId && <ReceiptDialog payment={v.payments.find((p) => p.id === receiptId)} v={v} onClose={() => setReceiptId(null)} />}
    </div>
  );
}
