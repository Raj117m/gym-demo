"use client";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useCtx } from "@/lib/useCtx";
import { addPayment, logReminders, renewMember } from "@/lib/store";
import {
  METHODS, PACKAGES, buildAdmin, fmtPhone, newCycleFor, offerApplies, offerLabel, priceWithOffer, receiptText, waLink,
  type AdminView, type Method, type PaymentRow, type Row, type ReminderLog,
} from "@/lib/gym";
import type { Ctx } from "@/lib/selectors";
import type { PlanTier } from "@/lib/seed";
import { receiptBlob } from "@/lib/receipt";
import { DAY, fmtDayShort, fmtINR, startOfDay } from "@/lib/dates";
import { Modal, toast } from "../ui";

export type AdminCtx = { ctx: Ctx; v: AdminView };
export function useAdmin(): AdminCtx | null {
  const ctx = useCtx();
  return useMemo(() => (ctx ? { ctx, v: buildAdmin(ctx) } : null), [ctx]);
}

// ---------- small helpers ----------
export const dayInput = (ts: number) => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
// A picked day plus "now" as the time of day when it is today, otherwise midday.
export function tsFromInput(s: string, now: number): number {
  const [y, m, d] = s.split("-").map(Number);
  const day = new Date(y, m - 1, d).getTime();
  return day === startOfDay(now) ? now : day + 12 * 3600000;
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[12px] text-ink-3">{hint}</span>}
    </label>
  );
}

export function StatusTag({ r }: { r: Row }) {
  if (r.expired) return <span className="tag tag-red">Expired</span>;
  if (r.daysLeft <= 7) return <span className="tag tag-yellow">Expires in {r.daysLeft}d</span>;
  return <span className="tag tag-green">Active</span>;
}

// ---------- WhatsApp link that also logs the reminder ----------
export function WaButton({
  phone, text, kind, memberId, label = "WhatsApp", primary = false,
}: {
  phone: string; text: string; kind: ReminderLog["kind"]; memberId: string; label?: string; primary?: boolean;
}) {
  return (
    <a
      className={`btn btn-sm ${primary ? "btn-primary" : ""}`}
      href={waLink(phone, text)}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => {
        logReminders([{ memberId, kind, auto: false }]);
        toast("WhatsApp opened with the message ready to send.");
      }}
      aria-label={`${label} to ${fmtPhone(phone)}`}
    >
      <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
        <path d="M12 2a10 10 0 0 0-8.6 15l-1.3 4.8 4.9-1.3A10 10 0 1 0 12 2Zm5.4 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.2-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.4.6c-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.1 1 2 1.3 2.3 1.4.3.1.4.1.6-.1l.8-1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.2.1.7-.1 1.3Z" />
      </svg>
      {label}
    </a>
  );
}

// ---------- member search picker ----------
export function MemberPicker({
  rows, value, onChange, filter, placeholder = "Search by name, ID or phone",
}: {
  rows: Row[]; value: string; onChange: (id: string) => void; filter?: (r: Row) => boolean; placeholder?: string;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const chosen = rows.find((r) => r.m.id === value);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return rows
      .filter((r) => (filter ? filter(r) : true))
      .filter((r) => !s || r.m.name.toLowerCase().includes(s) || r.profile.memberNo.toLowerCase().includes(s) || r.profile.phone.includes(s))
      .slice(0, 7);
  }, [rows, q, filter]);
  return (
    <div className="relative">
      <input
        className="input"
        placeholder={placeholder}
        value={open ? q : chosen ? `${chosen.profile.memberNo} · ${chosen.m.name}` : q}
        onFocus={() => { setOpen(true); setQ(""); }}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        aria-label="Member"
      />
      {open && (
        <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-[14px_4px_14px_4px] border-[1.5px] border-ink bg-[var(--paper)] shadow-[4px_4px_0_var(--ink)]">
          {list.length === 0 && <li className="p-3 text-[13px] text-ink-3">No member found.</li>}
          {list.map((r) => (
            <li key={r.m.id}>
              <button
                type="button"
                className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-yellow-bg"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => { onChange(r.m.id); setOpen(false); setQ(""); }}
              >
                <span>
                  <span className="font-semibold">{r.m.name}</span>
                  <span className="mono ml-2 text-[12px] text-ink-3">{r.profile.memberNo}</span>
                </span>
                {r.balance > 0 && <span className="tag tag-red">{fmtINR(r.balance)} due</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ---------- receipt: preview, download, share ----------
export function ReceiptDialog({ payment, v, onClose }: { payment: PaymentRow | undefined; v: AdminView; onClose: () => void }) {
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const row = payment ? v.byId.get(payment.memberId) : undefined;
  const cycleStart = payment?.cycleStart;
  const cycle = row && row.cycle.start === cycleStart ? row.cycle : undefined;

  useEffect(() => {
    if (!payment) return;
    let alive = true;
    let made: string | null = null;
    receiptBlob(payment, row?.profile, cycle ?? { start: payment.cycleStart, expiry: payment.cycleStart + (payment.tier === "Monthly" ? 30 : payment.tier === "Quarterly" ? 90 : 365) * DAY, tier: payment.tier, price: payment.price })
      .then((b) => { if (!alive) return; made = URL.createObjectURL(b); setBlob(b); setUrl(made); })
      .catch(() => {});
    return () => { alive = false; if (made) URL.revokeObjectURL(made); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payment?.id, payment?.balanceAfter]);

  if (!payment) return null;
  const name = `${payment.receiptNo}-${payment.name.replace(/\s+/g, "-")}.png`;

  function download() {
    if (!url) return;
    const a = document.createElement("a");
    a.href = url; a.download = name; a.click();
    toast("Receipt downloaded.");
  }
  async function share() {
    if (!payment) return;
    const text = receiptText(payment);
    const file = blob ? new File([blob], name, { type: "image/png" }) : null;
    if (file && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], text });
        logReminders([{ memberId: payment.memberId, kind: "receipt", auto: false }]);
        return;
      } catch {
        return; // cancelled
      }
    }
    window.open(waLink(payment.phone, text), "_blank", "noopener");
    logReminders([{ memberId: payment.memberId, kind: "receipt", auto: false }]);
    toast("WhatsApp opened with the receipt text. Download the image to attach it.");
  }

  return (
    <Modal title="Receipt" kicker={`${payment.receiptNo} · ${payment.name}`} onClose={onClose} maxWidth={560}>
      <div className="flex justify-center">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={`Receipt ${payment.receiptNo} for ${payment.name}, ${fmtINR(payment.amount)}`} className="max-h-[56vh] w-auto max-w-full" />
        ) : (
          <div className="skeleton h-[40vh] w-full" aria-busy="true" />
        )}
      </div>
      <div className="mt-5 flex flex-wrap gap-3">
        <button className="btn btn-primary" onClick={share} disabled={!url}>Share on WhatsApp</button>
        <button className="btn" onClick={download} disabled={!url}>Download image</button>
        <button className="btn btn-ghost ml-auto" onClick={onClose}>Done</button>
      </div>
      <p className="mt-3 text-[12px] text-ink-3">
        On a phone the image goes straight into WhatsApp. On a laptop WhatsApp opens with the text and you attach the downloaded image.
      </p>
    </Modal>
  );
}

// ---------- record a payment (full or partial) ----------
export function PayDialog({
  v, ctx, memberId, onClose, onSaved,
}: {
  v: AdminView; ctx: Ctx; memberId?: string; onClose: () => void; onSaved: (id: string) => void;
}) {
  const withBalance = v.rows.filter((r) => r.balance > 0);
  const [id, setId] = useState(memberId ?? withBalance[0]?.m.id ?? "");
  const row = v.byId.get(id);
  const [kind, setKind] = useState<"full" | "partial">("full");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<Method>("UPI");
  const [date, setDate] = useState(dayInput(ctx.now));
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const balance = row?.balance ?? 0;
  const shown = kind === "full" ? String(balance) : amount;

  function save() {
    if (!row) return setErr("Pick a member first.");
    if (balance <= 0) return setErr("This member has nothing pending. Use Renew to start a new membership.");
    const amt = Math.round(Number(shown));
    if (!amt || amt <= 0) return setErr("Enter the amount received.");
    if (amt > balance) return setErr(`That is more than the ${fmtINR(balance)} pending.`);
    const p = addPayment({
      memberId: row.m.id, date: tsFromInput(date, ctx.now), amount: amt, method, cycleStart: row.cycle.start,
      price: row.cycle.price, tier: row.cycle.tier, note: note.trim() || undefined,
    });
    toast(`${fmtINR(amt)} received from ${row.m.name.split(" ")[0]}.`);
    onSaved(p.id);
  }

  return (
    <Modal title="Record payment" kicker="Full or partial" onClose={onClose} maxWidth={560}>
      <div className="grid gap-4">
        <Field label="Member">
          <MemberPicker rows={v.rows} value={id} onChange={(x) => { setId(x); setErr(null); }} />
        </Field>
        {row && (
          <div className="panel-flat grid grid-cols-3 gap-2 p-3 text-center">
            <div><div className="kicker">Package</div><div className="font-bold">{row.cycle.tier}</div></div>
            <div><div className="kicker">Price</div><div className="num text-[20px]">{fmtINR(row.cycle.price)}</div></div>
            <div><div className="kicker">Pending</div><div className={`num text-[20px] ${balance > 0 ? "text-red" : "text-green"}`}>{fmtINR(balance)}</div></div>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <button type="button" className="choice" aria-pressed={kind === "full"} onClick={() => setKind("full")}>
            <div className="choice-title">Full payment</div><div className="choice-sub">Clears the {fmtINR(balance)} pending</div>
          </button>
          <button type="button" className="choice" aria-pressed={kind === "partial"} onClick={() => setKind("partial")}>
            <div className="choice-title">Partial payment</div><div className="choice-sub">Part now, rest later</div>
          </button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Amount received (₹)">
            <input className="input" inputMode="numeric" value={shown} disabled={kind === "full"} onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ""))} />
          </Field>
          <Field label="Payment date">
            <input className="input" type="date" value={date} max={dayInput(ctx.now)} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        <div>
          <span className="field-label">Method</span>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Payment method">
            {METHODS.map((m) => (
              <button key={m} type="button" className="chip" aria-pressed={method === m} onClick={() => setMethod(m)}>{m}</button>
            ))}
          </div>
        </div>
        <Field label="Note (optional)">
          <input className="input" value={note} placeholder="Ref no, who collected, etc." onChange={(e) => setNote(e.target.value)} />
        </Field>
        {err && <p role="alert" className="font-semibold text-red">{err}</p>}
        <div className="flex gap-3">
          <button className="btn btn-primary" onClick={save}>Save and make receipt</button>
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </Modal>
  );
}

// ---------- renew a membership ----------
export function RenewDialog({
  v, ctx, memberId, onClose, onSaved,
}: {
  v: AdminView; ctx: Ctx; memberId?: string; onClose: () => void; onSaved: (paymentId: string | null) => void;
}) {
  const [id, setId] = useState(memberId ?? "");
  const row = v.byId.get(id);
  const [tier, setTier] = useState<PlanTier | "">("");
  const [offerId, setOfferId] = useState("");
  const [pay, setPay] = useState<string | null>(null);
  const [method, setMethod] = useState<Method>("UPI");
  const [err, setErr] = useState<string | null>(null);
  const useTier = (tier || row?.cycle.tier || "Monthly") as PlanTier;
  const pkg = PACKAGES.find((p) => p.tier === useTier)!;
  const offers = v.activeOffers.filter((o) => offerApplies(o, useTier));
  const offer = offers.find((o) => o.id === offerId) ?? null;
  const price = priceWithOffer(pkg.price, offer);
  const payNow = pay === null ? price : Math.max(0, Math.round(Number(pay) || 0));
  const cyc = row ? newCycleFor(row, useTier, v.today, price, offer) : null;

  function save() {
    if (!row || !cyc) return setErr("Pick a member first.");
    if (payNow > price) return setErr(`That is more than the ${fmtINR(price)} due.`);
    const p = renewMember(row.m.id, cyc, payNow > 0 ? {
      memberId: row.m.id, date: ctx.now, amount: payNow, method, cycleStart: cyc.start, price, tier: useTier,
      note: offer ? `Renewal, ${offer.name}` : "Renewal",
    } : null);
    toast(`${row.m.name.split(" ")[0]} renewed until ${fmtDayShort(cyc.expiry)}.`);
    onSaved(p?.id ?? null);
  }

  return (
    <Modal title="Renew membership" kicker="Package, offer and payment" onClose={onClose} maxWidth={620}>
      <div className="grid gap-4">
        <Field label="Member">
          <MemberPicker rows={v.rows} value={id} onChange={(x) => { setId(x); setTier(""); setErr(null); }} />
        </Field>
        {row && (
          <p className="text-[13px] text-ink-2">
            Now on <b>{row.cycle.tier}</b>, {row.expired ? `expired ${fmtDayShort(row.cycle.expiry)}` : `valid until ${fmtDayShort(row.cycle.expiry)}`}.
            {row.balance > 0 && <span className="font-semibold text-red"> {fmtINR(row.balance)} is still pending on this period.</span>}
          </p>
        )}
        <div>
          <span className="field-label">Package</span>
          <div className="grid gap-3 sm:grid-cols-3">
            {PACKAGES.map((p) => (
              <button key={p.tier} type="button" className="choice" aria-pressed={useTier === p.tier} onClick={() => { setTier(p.tier); setOfferId(""); }}>
                <div className="choice-title">{p.tier}</div>
                <div className="choice-sub">{fmtINR(p.price)} · {p.days} days</div>
              </button>
            ))}
          </div>
        </div>
        <Field label="Offer">
          <select className="input" value={offerId} onChange={(e) => setOfferId(e.target.value)}>
            <option value="">No offer</option>
            {offers.map((o) => <option key={o.id} value={o.id}>{o.name} ({offerLabel(o)})</option>)}
          </select>
        </Field>
        <div className="panel-flat grid grid-cols-3 gap-2 p-3 text-center">
          <div><div className="kicker">To pay</div><div className="num text-[22px]">{fmtINR(price)}</div></div>
          <div><div className="kicker">Starts</div><div className="font-bold">{cyc ? fmtDayShort(cyc.start) : "-"}</div></div>
          <div><div className="kicker">Valid until</div><div className="font-bold">{cyc ? fmtDayShort(cyc.expiry) : "-"}</div></div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Collect now (₹)" hint={payNow < price ? `${fmtINR(price - payNow)} stays pending` : "Paid in full"}>
            <input className="input" inputMode="numeric" value={pay ?? String(price)} onChange={(e) => setPay(e.target.value.replace(/[^\d]/g, ""))} />
          </Field>
          <div>
            <span className="field-label">Method</span>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Payment method">
              {METHODS.map((m) => <button key={m} type="button" className="chip" aria-pressed={method === m} onClick={() => setMethod(m)}>{m}</button>)}
            </div>
          </div>
        </div>
        {err && <p role="alert" className="font-semibold text-red">{err}</p>}
        <div className="flex gap-3">
          <button className="btn btn-primary" onClick={save}>Renew{payNow > 0 ? " and make receipt" : ""}</button>
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </Modal>
  );
}
