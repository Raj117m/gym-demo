"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { addExpense, removeExpense } from "@/lib/store";
import { EXPENSE_CATEGORIES, attendanceMap, expiryText, fmtPhone, inMonth, presentOn } from "@/lib/gym";
import { MONTHS_LONG, fmtDayShort, fmtINR } from "@/lib/dates";
import { PageSkeleton, Panel, Stat, Modal, toast } from "../ui";
import { Field, StatusTag, WaButton, dayInput, tsFromInput, useAdmin } from "./shared";

function ExpenseDialog({ now, onClose }: { now: number; onClose: () => void }) {
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(dayInput(now));
  const [err, setErr] = useState<string | null>(null);
  function save() {
    const a = Math.round(Number(amount));
    if (!a || a <= 0) return setErr("Enter the amount spent.");
    addExpense({ category, label: label.trim() || category, amount: a, date: tsFromInput(date, now) });
    toast(`${fmtINR(a)} added to expenses.`);
    onClose();
  }
  return (
    <Modal title="Add expense" kicker="Money going out" onClose={onClose} maxWidth={480}>
      <div className="grid gap-4">
        <Field label="Category">
          <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
            {EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="What for (optional)"><input className="input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Treadmill belt, water cans..." /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Amount (₹)"><input className="input" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ""))} /></Field>
          <Field label="Date"><input className="input" type="date" value={date} max={dayInput(now)} onChange={(e) => setDate(e.target.value)} /></Field>
        </div>
        {err && <p role="alert" className="font-semibold text-red">{err}</p>}
        <div className="flex gap-3"><button className="btn btn-primary" onClick={save}>Add expense</button><button className="btn btn-ghost" onClick={onClose}>Cancel</button></div>
      </div>
    </Modal>
  );
}

export default function Dashboard() {
  const a = useAdmin();
  const [adding, setAdding] = useState(false);
  const [showExp, setShowExp] = useState(false);

  const att = useMemo(() => (a ? attendanceMap(a.ctx, a.v.rows.map((r) => r.m)) : null), [a]);
  if (!a || !att) return <PageSkeleton />;
  const { ctx, v } = a;

  const presentToday = v.rows.filter((r) => presentOn(att, r.m.id, v.today)).length;
  const due = v.rows
    .filter((r) => r.expired ? r.daysLeft >= -30 : r.daysLeft <= 7)
    .sort((x, y) => x.daysLeft - y.daysLeft);
  const topOffer = v.activeOffers[0] ?? null;
  const monthName = MONTHS_LONG[new Date(ctx.now).getMonth()];
  const monthExp = v.expenses.filter((e) => inMonth(e.date, ctx.now));
  const byCat = new Map<string, number>();
  monthExp.forEach((e) => byCat.set(e.category, (byCat.get(e.category) ?? 0) + e.amount));
  const profit = v.net >= 0;

  return (
    <div className="grid gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="kicker">Dashboard · {monthName}</div>
          <h1 className="display text-[40px] sm:text-[52px]">Your gym today</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/members" className="btn btn-sm">Add member</Link>
          <button className="btn btn-sm" onClick={() => setAdding(true)}>Add expense</button>
          <Link href="/admin/payments" className="btn btn-sm btn-primary">Record payment</Link>
        </div>
      </header>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Key numbers">
        <Stat label="Total members" value={v.rows.length} sub="Everyone ever admitted" />
        <Stat label="Active members" value={v.active} tone="green" sub={`${Math.round((v.active / Math.max(1, v.rows.length)) * 100)}% of all members`} />
        <Stat label="Expired members" value={v.expiredCount} tone="red" sub="Need a renewal" />
        <Stat label="Today's attendance" value={presentToday} sub={`of ${v.active} active members`} />
        <Stat label={`Revenue, ${monthName}`} value={fmtINR(v.monthRevenue)} sub={`${fmtINR(v.todayRevenue)} collected today`} />
        <Stat label="Pending balance" value={fmtINR(v.pending)} tone={v.pending > 0 ? "red" : "green"} sub={`${v.pendingCount} member${v.pendingCount === 1 ? "" : "s"} owe money`} />
        <Stat label={`Expenses, ${monthName}`} value={fmtINR(v.monthExpenses)} sub={<button className="underline underline-offset-2" onClick={() => setShowExp((x) => !x)}>{showExp ? "Hide" : "See"} breakdown</button>} />
        <Stat label="Net profit" value={(profit ? "" : "-") + fmtINR(Math.abs(v.net))} tone={profit ? "green" : "red"} sub={profit ? "Revenue minus expenses" : "Spending more than collected so far"} />
      </section>

      {showExp && (
        <Panel title={`Expenses in ${monthName}`} kicker="Where the money went" right={<button className="btn btn-sm btn-primary" onClick={() => setAdding(true)}>Add expense</button>}>
          <div className="table-wrap">
            <table className="log-table">
              <thead><tr><th>Date</th><th>Category</th><th>Details</th><th className="text-right">Amount</th><th /></tr></thead>
              <tbody>
                {monthExp.map((e) => (
                  <tr key={e.id}>
                    <td>{fmtDayShort(e.date)}</td><td>{e.category}</td><td className="text-ink-2">{e.label}</td>
                    <td className="mono text-right font-bold">{fmtINR(e.amount)}</td>
                    <td className="text-right">
                      {e.id.startsWith("exp-") && <button className="btn btn-sm btn-ghost" onClick={() => { removeExpense(e.id); toast("Expense removed."); }}>Remove</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Panel
          title="Renewals and WhatsApp reminders"
          kicker={`${due.length} member${due.length === 1 ? "" : "s"} to follow up`}
          right={<Link href="/admin/renewals" className="btn btn-sm">Open renewals</Link>}
          flush
        >
          {due.length === 0 ? (
            <p className="p-5 text-ink-2">Nobody is about to expire. Check back tomorrow.</p>
          ) : (
            <ul className="divide-y-[1.5px] divide-dashed divide-line-strong">
              {due.slice(0, 8).map((r) => (
                <li key={r.m.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="font-bold">{r.m.name} <span className="mono text-[12px] font-normal text-ink-3">{r.profile.memberNo}</span></div>
                    <div className="text-[13px] text-ink-2">
                      {r.cycle.tier} · {r.expired ? `expired ${fmtDayShort(r.cycle.expiry)}` : r.daysLeft === 0 ? "expires today" : `expires ${fmtDayShort(r.cycle.expiry)}`} · {fmtPhone(r.profile.phone)}
                    </div>
                  </div>
                  <StatusTag r={r} />
                  <WaButton phone={r.profile.phone} text={expiryText(r, topOffer)} kind="expiry" memberId={r.m.id} label="Remind" />
                </li>
              ))}
            </ul>
          )}
          {due.length > 8 && <div className="border-t-[1.5px] border-dashed border-line-strong px-5 py-3 text-[13px] text-ink-2">+{due.length - 8} more on the Renewals page</div>}
        </Panel>

        <div className="grid content-start gap-6">
          <Panel title="Pending payments" kicker="Owed by members" flush right={<Link href="/admin/payments" className="btn btn-sm">All payments</Link>}>
            {v.pendingCount === 0 ? (
              <p className="p-5 text-ink-2">Everyone is paid up.</p>
            ) : (
              <ul className="divide-y-[1.5px] divide-dashed divide-line-strong">
                {v.rows.filter((r) => r.balance > 0).sort((x, y) => y.balance - x.balance).slice(0, 5).map((r) => (
                  <li key={r.m.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0"><div className="truncate font-semibold">{r.m.name}</div><div className="text-[12px] text-ink-3">{r.cycle.tier} · {r.profile.memberNo}</div></div>
                    <div className="mono font-bold text-red">{fmtINR(r.balance)}</div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Money this month" kicker={monthName}>
            <div className="grid gap-2 text-[14px]">
              <div className="flex justify-between"><span className="text-ink-2">Collected</span><b className="mono text-green">{fmtINR(v.monthRevenue)}</b></div>
              {[...byCat.entries()].sort((x, y) => y[1] - x[1]).map(([c, n]) => (
                <div key={c} className="flex justify-between"><span className="text-ink-2">{c}</span><span className="mono">-{fmtINR(n)}</span></div>
              ))}
              <hr className="rule !my-1" />
              <div className="flex justify-between text-[16px]"><b>Net</b><b className={`mono ${profit ? "text-green" : "text-red"}`}>{profit ? "" : "-"}{fmtINR(Math.abs(v.net))}</b></div>
            </div>
          </Panel>
        </div>
      </div>
      {adding && <ExpenseDialog now={ctx.now} onClose={() => setAdding(false)} />}
    </div>
  );
}
