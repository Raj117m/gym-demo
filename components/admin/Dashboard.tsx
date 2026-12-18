"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { assignTrainer, addExpense, assignSignup } from "@/lib/store";
import { EXPENSE_CATEGORIES, expiryText, fmtPhone, inMonth, missText, pendingText } from "@/lib/gym";
import { MONTHS_LONG, fmtDayShort, fmtINR } from "@/lib/dates";
import { daysSinceLastVisit, pendingSignups, sessionsOf, unassignedMembers } from "@/lib/selectors";
import { TRAINERS } from "@/lib/seed";
import { PLAN_PRICES } from "@/lib/brand";
import { Modal, PageSkeleton, Panel, toast } from "../ui";
import { Field, PayDialog, ReceiptDialog, RenewDialog, WaButton, dayInput, tsFromInput, useAdmin } from "./shared";
import { AdmitDialog } from "./MembersPage";
import ImportDialog from "./ImportDialog";

function ExpenseDialog({ now, onClose }: { now: number; onClose: () => void }) {
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [amount, setAmount] = useState("");
  const [label, setLabel] = useState("");
  const [err, setErr] = useState<string | null>(null);
  function save() {
    const a = Math.round(Number(amount));
    if (!a || a <= 0) return setErr("Enter the amount spent.");
    addExpense({ category, label: label.trim() || category, amount: a, date: tsFromInput(dayInput(now), now) });
    toast(`${fmtINR(a)} added to expenses.`);
    onClose();
  }
  return (
    <Modal title="Add expense" kicker="Money going out" onClose={onClose} maxWidth={440}>
      <div className="grid gap-4">
        <Field label="Category"><select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>{EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Amount (₹)"><input className="input" inputMode="numeric" autoFocus value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ""))} /></Field>
        <Field label="What for (optional)"><input className="input" value={label} onChange={(e) => setLabel(e.target.value)} /></Field>
        {err && <p role="alert" className="font-semibold text-red">{err}</p>}
        <div className="flex gap-3"><button className="btn btn-primary" onClick={save}>Add expense</button><button className="btn btn-ghost" onClick={onClose}>Cancel</button></div>
      </div>
    </Modal>
  );
}

type Dlg = null | "admit" | "pay" | "renew" | "import" | "expense";

export default function Dashboard() {
  const a = useAdmin();
  const [dlg, setDlg] = useState<Dlg>(null);
  const [who, setWho] = useState<string | undefined>();
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const [picks, setPicks] = useState<Record<string, string>>({});

  const data = useMemo(() => {
    if (!a) return null;
    const { ctx, v } = a;
    const collect = v.rows.filter((r) => r.balance > 0).sort((x, y) => y.balance - x.balance);
    const renew = v.rows.filter((r) => (r.expired ? r.daysLeft >= -45 : r.daysLeft <= 7)).sort((x, y) => x.daysLeft - y.daysLeft);
    const quiet = v.rows
      .filter((r) => !r.expired)
      .map((r) => {
        const since = daysSinceLastVisit(ctx, sessionsOf(ctx, r.m));
        return { r, since };
      })
      .filter((x) => (x.since === null ? x.r.m.joinedDaysAgo > 7 : x.since >= 7))
      .sort((x, y) => (y.since ?? 999) - (x.since ?? 999));
    return { collect, renew, quiet, signups: pendingSignups(ctx), fresh: unassignedMembers(ctx) };
  }, [a]);

  if (!a || !data) return <PageSkeleton />;
  const { ctx, v } = a;
  const { collect, renew, quiet, signups, fresh } = data;
  const monthName = MONTHS_LONG[new Date(ctx.now).getMonth()];
  const topOffer = v.activeOffers[0] ?? null;
  const owed = collect.reduce((s, r) => s + r.balance, 0);
  const renewValue = renew.reduce((s, r) => s + r.cycle.price, 0);
  const quietValue = quiet.reduce((s, x) => s + x.r.cycle.price, 0);
  const profit = v.net >= 0;
  const open = (d: Dlg, id?: string) => { setWho(id); setDlg(d); };

  function assign(memberId: string, isSignup: boolean) {
    const t = picks[memberId];
    if (!t) return;
    if (isSignup) assignSignup(memberId, t); else assignTrainer(memberId, t);
    setPicks((p) => { const n = { ...p }; delete n[memberId]; return n; });
    toast(`Assigned to ${TRAINERS.find((x) => x.id === t)?.name}.`);
  }

  const assignRows = [
    ...fresh.map((m) => ({ id: m.id, name: m.name, sub: `${m.tier} · joined ${m.joinedDaysAgo === 0 ? "today" : `${m.joinedDaysAgo} days ago`}`, signup: false })),
    ...signups.map((s) => ({ id: s.id, name: s.name, sub: `${s.tier} · ${fmtINR(PLAN_PRICES[s.tier].price)} · paid, no trainer`, signup: true })),
  ];

  return (
    <div className="grid gap-6">
      <header>
        <div className="kicker">Today · {monthName}</div>
        <h1 className="display text-[36px] sm:text-[48px]">Money to chase</h1>
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="btn btn-primary btn-xl" onClick={() => open("admit")}>+ Add member</button>
          <button className="btn btn-xl" onClick={() => open("pay")}>Record payment</button>
          <button className="btn btn-xl" onClick={() => open("import")}>Import sheet</button>
        </div>
      </header>

      <Panel title="New members: pick a trainer" kicker={assignRows.length ? `${assignRows.length} waiting` : "All assigned"}>
        {assignRows.length === 0 ? <p className="text-ink-2">Every member has a trainer. New members show up here to be assigned.</p> : (
          <div className="grid gap-3">
            {assignRows.map((m) => (
              <div key={m.id} className="panel-flat flex flex-wrap items-center gap-3 p-3">
                <div className="min-w-0 flex-1"><div className="font-bold">{m.name}</div><div className="text-[13px] text-ink-2">{m.sub}</div></div>
                <select className="input !w-auto min-w-[180px]" aria-label={`Trainer for ${m.name}`} value={picks[m.id] ?? ""} onChange={(e) => setPicks((p) => ({ ...p, [m.id]: e.target.value }))}>
                  <option value="">Choose trainer</option>
                  {TRAINERS.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
                <button className="btn btn-primary" disabled={!picks[m.id]} onClick={() => assign(m.id, m.signup)}>Assign</button>
              </div>
            ))}
          </div>
        )}
      </Panel>

      <section className="grid gap-3 sm:grid-cols-3" aria-label="Money on the table">
        <a href="#collect" className="panel panel-pad block"><div className="kicker">To collect</div><div className="display mt-1 text-[34px] text-red">{fmtINR(owed)}</div><div className="text-[13px] text-ink-2">{collect.length} member{collect.length === 1 ? " owes" : "s owe"} money</div></a>
        <a href="#renew" className="panel panel-pad block"><div className="kicker">Renewals due</div><div className="display mt-1 text-[34px]">{fmtINR(renewValue)}</div><div className="text-[13px] text-ink-2">{renew.length} expired or ending this week</div></a>
        <a href="#quiet" className="panel panel-pad block"><div className="kicker">Gone quiet</div><div className="display mt-1 text-[34px]">{fmtINR(quietValue)}</div><div className="text-[13px] text-ink-2">{quiet.length} paid members not seen for 7+ days</div></a>
      </section>

      <div id="collect" className="scroll-mt-24">
        <Panel title="Collect payments" kicker={`${fmtINR(owed)} pending`} flush>
          {collect.length === 0 ? <p className="p-5 text-ink-2">Everyone is paid up.</p> : (
            <ul className="divide-y-[1.5px] divide-dashed divide-line-strong">
              {collect.slice(0, 10).map((r) => (
                <li key={r.m.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <div className="min-w-0 flex-1"><div className="font-bold">{r.m.name}</div><div className="text-[13px] text-ink-2">{r.cycle.tier} · {fmtPhone(r.profile.phone)}</div></div>
                  <b className="mono text-red">{fmtINR(r.balance)}</b>
                  <WaButton phone={r.profile.phone} text={pendingText(r)} kind="pending" memberId={r.m.id} label="Remind" />
                  <button className="btn btn-sm btn-primary" onClick={() => open("pay", r.m.id)}>Collect</button>
                </li>
              ))}
            </ul>
          )}
          {collect.length > 10 && <div className="px-5 py-3 text-[13px] text-ink-2">+{collect.length - 10} more on the <Link className="underline" href="/owner/payments">Payments</Link> page</div>}
        </Panel>
      </div>

      <div id="renew" className="scroll-mt-24">
        <Panel title="Renewals" kicker={`${renew.length} to follow up`} flush>
          {renew.length === 0 ? <p className="p-5 text-ink-2">Nobody is about to expire.</p> : (
            <ul className="divide-y-[1.5px] divide-dashed divide-line-strong">
              {renew.slice(0, 10).map((r) => (
                <li key={r.m.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <div className="min-w-0 flex-1"><div className="font-bold">{r.m.name}</div><div className="text-[13px] text-ink-2">{r.expired ? `Expired ${fmtDayShort(r.cycle.expiry)}` : r.daysLeft === 0 ? "Expires today" : `Expires ${fmtDayShort(r.cycle.expiry)} (${r.daysLeft}d)`} · {fmtPhone(r.profile.phone)}</div></div>
                  <WaButton phone={r.profile.phone} text={expiryText(r, topOffer)} kind="expiry" memberId={r.m.id} label="Remind" />
                  <button className="btn btn-sm btn-primary" onClick={() => open("renew", r.m.id)}>Renew</button>
                </li>
              ))}
            </ul>
          )}
          {renew.length > 10 && <div className="px-5 py-3 text-[13px] text-ink-2">+{renew.length - 10} more on the <Link className="underline" href="/owner/renewals">Renewals</Link> page</div>}
        </Panel>
      </div>

      <div id="quiet" className="scroll-mt-24">
        <Panel title="Stopped coming" kicker="Paid up, not seen for 7+ days" flush>
          {quiet.length === 0 ? <p className="p-5 text-ink-2">Everyone paid is still coming. No visits are recorded yet for new members.</p> : (
            <ul className="divide-y-[1.5px] divide-dashed divide-line-strong">
              {quiet.slice(0, 10).map(({ r, since }) => (
                <li key={r.m.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <div className="min-w-0 flex-1"><div className="font-bold">{r.m.name}</div><div className="text-[13px] text-ink-2">{since === null ? "No visit recorded" : `Last seen ${since} days ago`} · {fmtINR(r.cycle.price)} plan · {fmtPhone(r.profile.phone)}</div></div>
                  <WaButton phone={r.profile.phone} text={missText(r, since)} kind="offer" memberId={r.m.id} label="Message" />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t-[1.5px] border-dashed border-line-strong pt-4 text-[14px]">
        <span className="text-ink-2">{monthName}: collected <b className="mono text-green">{fmtINR(v.monthRevenue)}</b> · spent <b className="mono">{fmtINR(v.monthExpenses)}</b> · net <b className={`mono ${profit ? "text-green" : "text-red"}`}>{profit ? "" : "-"}{fmtINR(Math.abs(v.net))}</b></span>
        <button className="btn btn-sm" onClick={() => open("expense")}>Add expense</button>
      </div>

      {dlg === "admit" && <AdmitDialog a={a} onClose={() => setDlg(null)} onDone={(pid) => { setDlg(null); if (pid) setReceiptId(pid); }} />}
      {dlg === "import" && <ImportDialog a={a} onClose={() => setDlg(null)} />}
      {dlg === "expense" && <ExpenseDialog now={ctx.now} onClose={() => setDlg(null)} />}
      {dlg === "pay" && <PayDialog v={v} ctx={ctx} memberId={who} onClose={() => setDlg(null)} onSaved={(id) => { setDlg(null); setReceiptId(id); }} />}
      {dlg === "renew" && <RenewDialog v={v} ctx={ctx} memberId={who} onClose={() => setDlg(null)} onSaved={(id) => { setDlg(null); if (id) setReceiptId(id); }} />}
      {receiptId && <ReceiptDialog payment={v.payments.find((p) => p.id === receiptId)} v={v} onClose={() => setReceiptId(null)} />}
    </div>
  );
}
