"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { addOffer, logReminders, setAutoAlerts, toggleOffer } from "@/lib/store";
import { PACKAGES, expiryText, fmtPhone, offerLabel, pendingText, type Row } from "@/lib/gym";
import type { PlanTier } from "@/lib/seed";
import { fmtAgo, fmtDayShort, fmtINR } from "@/lib/dates";
import { Empty, PageSkeleton, Panel, toast } from "../ui";
import { Field, ReceiptDialog, RenewDialog, StatusTag, WaButton, dayInput, useAdmin } from "./shared";

type Window = "expired" | "week" | "month" | "all";
const DAY_MS = 86400000;

export default function RenewalsPage() {
  const a = useAdmin();
  const [more, setMore] = useState(false);
  const [win, setWin] = useState<Window>("all");
  const [offerId, setOfferId] = useState("");
  const [renewing, setRenewing] = useState<string | null | false>(false);
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", kind: "percent" as "percent" | "flat", value: "", tier: "All" as PlanTier | "All", until: "" });
  const [formErr, setFormErr] = useState<string | null>(null);

  // Automatic alerts: members close to expiry are logged once every 3 days while the switch is on.
  const ran = useRef(false);
  const ctx = a?.ctx, v = a?.v;
  useEffect(() => {
    if (!ctx || !v || ran.current || !ctx.store.autoAlerts) return;
    ran.current = true;
    const recent = new Set(ctx.store.reminderLog.filter((l) => l.auto && l.kind === "expiry" && ctx.now - l.at < 3 * DAY_MS).map((l) => l.memberId));
    const fresh = v.rows.filter((r) => (r.expired ? r.daysLeft >= -7 : r.daysLeft <= 3) && !recent.has(r.m.id));
    if (fresh.length) {
      logReminders(fresh.map((r) => ({ memberId: r.m.id, kind: "expiry" as const, auto: true })));
      toast(`Auto alerts queued for ${fresh.length} member${fresh.length === 1 ? "" : "s"}.`);
    }
  }, [ctx, v]);

  const list = useMemo<Row[]>(() => {
    if (!v) return [];
    const rows = v.rows.filter((r) => (win === "all" ? true : win === "expired" ? r.expired : win === "week" ? !r.expired && r.daysLeft <= 7 : !r.expired && r.daysLeft <= 30));
    return rows.sort((x, y) => (win === "expired" ? y.daysLeft - x.daysLeft : x.daysLeft - y.daysLeft));
  }, [v, win]);

  if (!a || !v || !ctx) return <PageSkeleton />;
  const offer = v.activeOffers.find((o) => o.id === offerId) ?? null;
  const counts = {
    expired: v.rows.filter((r) => r.expired).length,
    week: v.rows.filter((r) => !r.expired && r.daysLeft <= 7).length,
    month: v.rows.filter((r) => !r.expired && r.daysLeft <= 30).length,
  };
  const pendingRows = v.rows.filter((r) => r.balance > 0).sort((x, y) => y.balance - x.balance);
  const log = ctx.store.reminderLog.slice().reverse().slice(0, 8);
  const KIND = { expiry: "Expiry alert", pending: "Pending payment", offer: "Offer", receipt: "Receipt" } as const;

  function createOffer() {
    const value = Math.round(Number(form.value));
    if (form.name.trim().length < 3) return setFormErr("Give the offer a name.");
    if (!value || value <= 0) return setFormErr("Enter the discount value.");
    if (form.kind === "percent" && value > 60) return setFormErr("A percentage above 60 looks like a typo.");
    addOffer({ name: form.name.trim(), kind: form.kind, value, tier: form.tier, until: form.until ? new Date(form.until + "T23:59").getTime() : null, active: true });
    setForm({ name: "", kind: "percent", value: "", tier: "All", until: "" });
    setFormErr(null);
    toast("Offer created and switched on.");
  }

  return (
    <div className="grid gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div><div className="kicker">Renewals</div><h1 className="display text-[40px] sm:text-[52px]">Who is due to renew</h1></div>
        <button className="btn btn-primary" onClick={() => setRenewing(null)}>Renew a member</button>
      </header>


      <section className="grid gap-3" aria-label="Packages, offers and alerts">
        <div className="grid grid-cols-3 gap-3">
          {PACKAGES.map((p, i) => {
            const n = v.rows.filter((r) => r.cycle.tier === p.tier && !r.expired).length;
            return (
              <div key={p.tier} className={`panel-flat p-3 ${i === 1 ? "!bg-yellow-bg" : ""}`}>
                <div className="kicker">{p.tier}{i === 1 ? " · top" : ""}</div>
                <div className="num text-[22px] sm:text-[28px]">{fmtINR(p.price)}</div>
                <div className="text-[12px] text-ink-2">{n} active</div>
              </div>
            );
          })}
        </div>
        <div className="panel-flat flex flex-wrap items-center gap-2 p-3">
          <span className="field-label !mb-0">Auto WhatsApp alerts</span>
          <button className="chip" role="switch" aria-checked={ctx.store.autoAlerts} aria-pressed={ctx.store.autoAlerts} onClick={() => { setAutoAlerts(!ctx.store.autoAlerts); ran.current = false; toast(ctx.store.autoAlerts ? "Automatic alerts off." : "Automatic alerts on."); }}>{ctx.store.autoAlerts ? "On" : "Off"}</button>
          <span className="text-[12px] text-ink-3">Expiring in 3 days or lapsed 7 days</span>
        </div>
        <div className="panel-flat flex flex-wrap items-center gap-2 p-3">
          <span className="field-label !mb-0">Offers</span>
          {v.offers.map((o) => (
            <button key={o.id} className="chip" role="switch" aria-checked={o.active} aria-pressed={o.active} onClick={() => toggleOffer(o.id)}>{o.name} · {o.active ? "On" : "Off"}</button>
          ))}
        </div>
      </section>

      <Panel title="Expiry list" kicker="Who needs a renewal" flush right={
        <div className="flex flex-wrap gap-2" role="group" aria-label="Expiry window">
          {([["expired", `Expired ${counts.expired}`], ["week", `Next 7 days ${counts.week}`], ["month", `Next 30 days ${counts.month}`], ["all", `Everyone ${v.rows.length}`]] as [Window, string][]).map(([k, l]) => (
            <button key={k} className="chip" aria-pressed={win === k} onClick={() => setWin(k)}>{l}</button>
          ))}
        </div>
      }>
        <div className="flex flex-wrap items-center gap-3 border-b-[1.5px] border-dashed border-line-strong px-5 py-3">
          <span className="field-label !mb-0">Add an offer to the message</span>
          <select className="input !w-auto !min-h-[38px]" value={offerId} onChange={(e) => setOfferId(e.target.value)} aria-label="Offer to include">
            <option value="">No offer</option>
            {v.activeOffers.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </div>
        {list.length === 0 ? (
          <div className="p-5"><Empty title="Nobody here" body="No member falls in this window." /></div>
        ) : (
          <ul className="divide-y-[1.5px] divide-dashed divide-line-strong">
            {list.slice(0, 25).map((r) => (
              <li key={r.m.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <div className="font-bold">{r.m.name} <span className="mono text-[12px] font-normal text-ink-3">{r.profile.memberNo}</span></div>
                  <div className="text-[13px] text-ink-2">{r.cycle.tier} · {r.expired ? `expired ${fmtDayShort(r.cycle.expiry)}` : `expires ${fmtDayShort(r.cycle.expiry)}`} · {fmtPhone(r.profile.phone)}{r.balance > 0 ? ` · ${fmtINR(r.balance)} pending` : ""}</div>
                </div>
                <StatusTag r={r} />
                <WaButton phone={r.profile.phone} text={expiryText(r, offer)} kind="expiry" memberId={r.m.id} />
                <button className="btn btn-sm btn-primary" onClick={() => setRenewing(r.m.id)}>Renew</button>
              </li>
            ))}
          </ul>
        )}
        {list.length > 25 && <div className="border-t-[1.5px] border-dashed border-line-strong px-5 py-3 text-[13px] text-ink-2">Showing the first 25 of {list.length}.</div>}
      </Panel>

      <div className="grid gap-6">
        <Panel title="Pending payment reminders" kicker={`${pendingRows.length} member${pendingRows.length === 1 ? "" : "s"} owe ${fmtINR(v.pending)}`} flush>
          {pendingRows.length === 0 ? <p className="p-5 text-ink-2">Everyone is paid up.</p> : (
            <ul className="divide-y-[1.5px] divide-dashed divide-line-strong">
              {pendingRows.slice(0, 8).map((r) => (
                <li key={r.m.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <div className="min-w-0 flex-1"><div className="font-semibold">{r.m.name}</div><div className="text-[12px] text-ink-3">{r.cycle.tier} · paid {fmtINR(r.paid)} of {fmtINR(r.cycle.price)}</div></div>
                  <b className="mono text-red">{fmtINR(r.balance)}</b>
                  <WaButton phone={r.profile.phone} text={pendingText(r)} kind="pending" memberId={r.m.id} label="Remind" />
                </li>
              ))}
            </ul>
          )}
          {pendingRows.length > 8 && <div className="border-t-[1.5px] border-dashed border-line-strong px-5 py-3 text-[13px] text-ink-2">+{pendingRows.length - 8} more on the Payments page</div>}
        </Panel>

      </div>

      <button className="btn" aria-expanded={more} onClick={() => setMore(!more)}>{more ? "Hide offer form and alert log" : "Create an offer, alert log"}</button>
      {more && (<>
        <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Renewal offers" kicker="Discounts you can attach" flush>
          <ul className="divide-y-[1.5px] divide-dashed divide-line-strong">
            {v.offers.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{o.name}</div>
                  <div className="text-[12px] text-ink-3">{offerLabel(o)} · {o.tier === "All" ? "any package" : o.tier} · {o.until ? `until ${fmtDayShort(o.until)}` : "no end date"}</div>
                </div>
                <button className="chip" role="switch" aria-checked={o.active} aria-pressed={o.active} onClick={() => toggleOffer(o.id)}>{o.active ? "On" : "Off"}</button>
              </li>
            ))}
          </ul>
          <div className="grid gap-3 border-t-[1.5px] border-dashed border-line-strong p-5">
            <div className="kicker">New offer</div>
            <Field label="Name"><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Diwali special: 12% off" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Discount type">
                <select className="input" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as "percent" | "flat" })}><option value="percent">Percent off</option><option value="flat">Rupees off</option></select>
              </Field>
              <Field label={form.kind === "percent" ? "Percent" : "Rupees"}><input className="input" inputMode="numeric" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value.replace(/[^\d]/g, "") })} /></Field>
              <Field label="Package">
                <select className="input" value={form.tier} onChange={(e) => setForm({ ...form, tier: e.target.value as PlanTier | "All" })}><option value="All">Any package</option>{PACKAGES.map((p) => <option key={p.tier}>{p.tier}</option>)}</select>
              </Field>
              <Field label="Valid until (optional)"><input className="input" type="date" min={dayInput(ctx.now)} value={form.until} onChange={(e) => setForm({ ...form, until: e.target.value })} /></Field>
            </div>
            {formErr && <p role="alert" className="font-semibold text-red">{formErr}</p>}
            <div><button className="btn btn-primary" onClick={createOffer}>Create offer</button></div>
          </div>
        </Panel>
        </div>

      <Panel title="Automatic WhatsApp alerts" kicker="Expiry alerts" right={
        <button className="chip" role="switch" aria-checked={ctx.store.autoAlerts} aria-pressed={ctx.store.autoAlerts} onClick={() => { setAutoAlerts(!ctx.store.autoAlerts); ran.current = false; toast(ctx.store.autoAlerts ? "Automatic alerts off." : "Automatic alerts on."); }}>
          {ctx.store.autoAlerts ? "On" : "Off"}
        </button>
      }>
        <p className="text-ink-2">
          When this is on, every member who expires within 3 days, or lapsed in the last 7, is queued for an alert once every 3 days. This demo logs the alert here. Sending it with no tap needs a WhatsApp Business account, which is the one thing to connect when you go live. Until then, tap WhatsApp on any member below to send it yourself.
        </p>
        {log.length > 0 && (
          <ul className="mt-4 grid gap-1 text-[13px]">
            {log.map((l) => {
              const r = v.byId.get(l.memberId);
              return (
                <li key={l.id} className="flex flex-wrap justify-between gap-2 border-b border-dashed border-line pb-1">
                  <span><b>{r?.m.name ?? "Member"}</b> · {KIND[l.kind]}</span>
                  <span className="text-ink-3">{l.auto ? "queued automatically" : "sent by you"} · {fmtAgo(l.at, ctx.now)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
      </>)}
      {renewing !== false && <RenewDialog v={v} ctx={ctx} memberId={renewing ?? undefined} onClose={() => setRenewing(false)} onSaved={(pid) => { setRenewing(false); if (pid) setReceiptId(pid); }} />}
      {receiptId && <ReceiptDialog payment={v.payments.find((p) => p.id === receiptId)} v={v} onClose={() => setReceiptId(null)} />}
    </div>
  );
}
