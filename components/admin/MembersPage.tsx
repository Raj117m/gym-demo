"use client";
import { useMemo, useState } from "react";
import { admitMember, updateProfile } from "@/lib/store";
import {
  METHODS, PACKAGES, CYCLE_DAYS, fmtPhone, newCycleFor, expiryText, type Method, type Row,
} from "@/lib/gym";
import { TRAINERS, type Member, type PlanTier } from "@/lib/seed";
import { DAY, addDays, fmtDateYY, fmtDayShort, fmtINR, startOfDay } from "@/lib/dates";
import { Empty, Initials, Modal, PageSkeleton, Panel, toast } from "../ui";
import {
  Field, PayDialog, ReceiptDialog, RenewDialog, StatusTag, WaButton, dayInput, useAdmin, type AdminCtx,
} from "./shared";

import ImportDialog from "./ImportDialog";

type Filter = "all" | "active" | "expired";

// ---------- admission form ----------
function AdmitDialog({ a, onClose, onDone }: { a: AdminCtx; onClose: () => void; onDone: (paymentId: string | null) => void }) {
  const { ctx, v } = a;
  const nextNo = `KG-${String(v.rows.length + 1).padStart(4, "0")}`;
  const [name, setName] = useState("");
  const [sex, setSex] = useState<"male" | "female">("male");
  const [age, setAge] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [join, setJoin] = useState(dayInput(ctx.now));
  const [tier, setTier] = useState<PlanTier>("Monthly");
  const [medical, setMedical] = useState("");
  const [paid, setPaid] = useState<string | null>(null);
  const [method, setMethod] = useState<Method>("UPI");
  const [err, setErr] = useState<string | null>(null);

  const pkg = PACKAGES.find((p) => p.tier === tier)!;
  const joinTs = (() => { const [y, m, d] = join.split("-").map(Number); return new Date(y, m - 1, d).getTime(); })();
  const expiry = addDays(joinTs, CYCLE_DAYS[tier]);
  const payNow = paid === null ? pkg.price : Math.max(0, Math.round(Number(paid) || 0));

  function save() {
    if (name.trim().length < 2) return setErr("Enter the member's full name.");
    if (!/^[6-9]\d{9}$/.test(phone)) return setErr("Enter a 10 digit mobile number starting with 6, 7, 8 or 9.");
    if (address.trim().length < 5) return setErr("Enter the address.");
    if (payNow > pkg.price) return setErr(`That is more than the ${fmtINR(pkg.price)} package price.`);
    const id = `m-${Date.now().toString(36)}`;
    const today = startOfDay(ctx.now);
    const member: Member = {
      id, name: name.trim(), sex, age: Math.round(Number(age)) || 25, heightCm: sex === "male" ? 172 : 160, weightKg: sex === "male" ? 70 : 58,
      tier, joinedDaysAgo: Math.max(0, Math.round((today - joinTs) / DAY)), renewsInDays: 30,
      trainerId: TRAINERS[v.rows.length % TRAINERS.length].id, goal: "general", experience: "never", daysPerWeek: 3,
      limitations: [], attendance: 0, hour: 18, lapsedDays: 0, persona: false, blank: true, seedNutrition: false, diet: "veg",
    };
    const p = admitMember(
      member,
      { memberNo: nextNo, phone, address: address.trim(), joinTs, medical: medical.trim() || "None declared" },
      { start: joinTs, expiry, tier, price: pkg.price },
      payNow > 0 ? { memberId: id, date: ctx.now, amount: payNow, method, cycleStart: joinTs, price: pkg.price, tier, note: "Admission" } : null,
    );
    toast(`${member.name} admitted as ${nextNo}.`);
    onDone(p?.id ?? null);
  }

  return (
    <Modal title="Admit new member" kicker={`Member ID ${nextNo} (automatic)`} onClose={onClose} maxWidth={680}>
      <div className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-[1fr_auto_auto]">
          <Field label="Full name"><input className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" /></Field>
          <div>
            <span className="field-label">Gender</span>
            <div className="flex gap-2" role="group" aria-label="Gender">
              {(["male", "female"] as const).map((x) => <button key={x} type="button" className="chip" aria-pressed={sex === x} onClick={() => setSex(x)}>{x === "male" ? "Male" : "Female"}</button>)}
            </div>
          </div>
          <Field label="Age"><input className="input !w-20" inputMode="numeric" value={age} onChange={(e) => setAge(e.target.value.replace(/[^\d]/g, "").slice(0, 2))} /></Field>
        </div>
        <Field label="Contact number" hint="Used for WhatsApp receipts and reminders"><input className="input" inputMode="numeric" value={phone} onChange={(e) => setPhone(e.target.value.replace(/[^\d]/g, "").slice(0, 10))} placeholder="10 digit mobile" /></Field>
        <Field label="Address"><textarea className="input" rows={2} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Flat, building, area, city" /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Joining date"><input className="input" type="date" value={join} max={dayInput(ctx.now)} onChange={(e) => setJoin(e.target.value)} /></Field>
          <div className="panel-flat p-3"><div className="kicker">Expiry date (automatic)</div><div className="display mt-1 text-[22px]">{fmtDayShort(expiry)}</div><div className="text-[12px] text-ink-3">{CYCLE_DAYS[tier]} days from joining</div></div>
        </div>
        <div>
          <span className="field-label">Membership type</span>
          <div className="grid gap-3 sm:grid-cols-3">
            {PACKAGES.map((p) => (
              <button key={p.tier} type="button" className="choice" aria-pressed={tier === p.tier} onClick={() => { setTier(p.tier); setPaid(null); }}>
                <div className="choice-title">{p.tier}</div><div className="choice-sub">{fmtINR(p.price)} · {p.days} days</div>
              </button>
            ))}
          </div>
        </div>
        <Field label="Medical note" hint="Injuries, conditions, medicines. Trainers see this."><textarea className="input" rows={2} value={medical} onChange={(e) => setMedical(e.target.value)} placeholder="Leave blank if none" /></Field>
        <div className="panel-flat grid gap-3 p-3 sm:grid-cols-[1fr_auto]">
          <Field label="Collect at admission (₹)" hint={payNow < pkg.price ? `${fmtINR(pkg.price - payNow)} will stay pending` : "Paid in full"}>
            <input className="input" inputMode="numeric" value={paid ?? String(pkg.price)} onChange={(e) => setPaid(e.target.value.replace(/[^\d]/g, ""))} />
          </Field>
          <div>
            <span className="field-label">Method</span>
            <div className="flex gap-2" role="group" aria-label="Payment method">
              {METHODS.map((m) => <button key={m} type="button" className="chip" aria-pressed={method === m} onClick={() => setMethod(m)}>{m}</button>)}
            </div>
          </div>
        </div>
        {err && <p role="alert" className="font-semibold text-red">{err}</p>}
        <div className="flex gap-3"><button className="btn btn-primary" onClick={save}>Admit member</button><button className="btn btn-ghost" onClick={onClose}>Cancel</button></div>
      </div>
    </Modal>
  );
}

// ---------- one member's file ----------
function MemberFile({ a, row, onClose, onPay, onRenew, onReceipt }: {
  a: AdminCtx; row: Row; onClose: () => void; onPay: () => void; onRenew: () => void; onReceipt: (id: string) => void;
}) {
  const { v } = a;
  const [edit, setEdit] = useState(false);
  const [phone, setPhone] = useState(row.profile.phone);
  const [address, setAddress] = useState(row.profile.address);
  const [medical, setMedical] = useState(row.profile.medical);
  const [err, setErr] = useState<string | null>(null);
  const history = v.payments.filter((p) => p.memberId === row.m.id);

  function save() {
    if (!/^[6-9]\d{9}$/.test(phone)) return setErr("Enter a 10 digit mobile number.");
    updateProfile(row.m.id, { phone, address: address.trim(), medical: medical.trim() || "None declared" });
    toast("Member details saved.");
    setEdit(false); setErr(null);
  }
  const P = row.profile;
  return (
    <Modal title={row.m.name} kicker={`${P.memberNo} · ${row.cycle.tier}`} onClose={onClose} maxWidth={720}>
      <div className="flex flex-wrap items-center gap-3">
        <StatusTag r={row} />
        {row.balance > 0 && <span className="tag tag-red">{fmtINR(row.balance)} pending</span>}
        <div className="ml-auto flex flex-wrap gap-2">
          <button className="btn btn-sm" onClick={onPay} disabled={row.balance <= 0}>Record payment</button>
          <button className="btn btn-sm btn-primary" onClick={onRenew}>Renew</button>
          <WaButton phone={P.phone} text={expiryText(row, v.activeOffers[0])} kind="expiry" memberId={row.m.id} />
        </div>
      </div>
      <dl className="mt-5 grid gap-x-6 gap-y-3 sm:grid-cols-2">
        <div><dt className="kicker">Member ID</dt><dd className="mono font-bold">{P.memberNo}</dd></div>
        <div><dt className="kicker">Membership type</dt><dd className="font-bold">{row.cycle.tier}, {fmtINR(row.cycle.price)}</dd></div>
        <div><dt className="kicker">Joining date</dt><dd className="font-bold">{fmtDayShort(P.joinTs)} {new Date(P.joinTs).getFullYear()}</dd></div>
        <div><dt className="kicker">Expiry date</dt><dd className={`font-bold ${row.expired ? "text-red" : ""}`}>{fmtDayShort(row.cycle.expiry)} {new Date(row.cycle.expiry).getFullYear()}</dd></div>
        {!edit ? (
          <>
            <div><dt className="kicker">Contact</dt><dd className="font-bold">{fmtPhone(P.phone)}</dd></div>
            <div><dt className="kicker">Address</dt><dd>{P.address}</dd></div>
            <div className="sm:col-span-2"><dt className="kicker">Medical note</dt><dd className={P.medical === "None declared" ? "text-ink-3" : "font-semibold"}>{P.medical}</dd></div>
          </>
        ) : (
          <>
            <Field label="Contact"><input className="input" inputMode="numeric" value={phone} onChange={(e) => setPhone(e.target.value.replace(/[^\d]/g, "").slice(0, 10))} /></Field>
            <Field label="Address"><input className="input" value={address} onChange={(e) => setAddress(e.target.value)} /></Field>
            <div className="sm:col-span-2"><Field label="Medical note"><textarea className="input" rows={2} value={medical} onChange={(e) => setMedical(e.target.value)} /></Field></div>
          </>
        )}
      </dl>
      {err && <p role="alert" className="mt-2 font-semibold text-red">{err}</p>}
      <div className="mt-3 flex gap-2">
        {!edit ? <button className="btn btn-sm" onClick={() => setEdit(true)}>Edit details</button> : (<><button className="btn btn-sm btn-primary" onClick={save}>Save</button><button className="btn btn-sm btn-ghost" onClick={() => setEdit(false)}>Cancel</button></>)}
      </div>
      <hr className="rule" />
      <div className="kicker mb-2">Payment history</div>
      {history.length === 0 ? <p className="text-ink-2">No payments recorded yet.</p> : (
        <div className="table-wrap">
          <table className="log-table">
            <thead><tr><th>Date</th><th>Receipt</th><th>Method</th><th className="text-right">Paid</th><th className="text-right">Balance</th><th /></tr></thead>
            <tbody>
              {history.slice(0, 8).map((p) => (
                <tr key={p.id}>
                  <td>{fmtDayShort(p.date)}</td><td className="mono">{p.receiptNo}</td><td>{p.method}</td>
                  <td className="mono text-right font-bold">{fmtINR(p.amount)}</td>
                  <td className={`mono text-right ${p.balanceAfter > 0 ? "text-red" : "text-green"}`}>{fmtINR(p.balanceAfter)}</td>
                  <td className="text-right"><button className="btn btn-sm btn-ghost" onClick={() => onReceipt(p.id)}>Receipt</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  );
}

export default function MembersPage() {
  const a = useAdmin();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [admitting, setAdmitting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [paying, setPaying] = useState<string | null>(null);
  const [renewing, setRenewing] = useState<string | null>(null);
  const [receiptId, setReceiptId] = useState<string | null>(null);

  const list = useMemo(() => {
    if (!a) return [];
    const s = q.trim().toLowerCase();
    return a.v.rows
      .filter((r) => (filter === "all" ? true : filter === "active" ? !r.expired : r.expired))
      .filter((r) => !s || r.m.name.toLowerCase().includes(s) || r.profile.memberNo.toLowerCase().includes(s) || r.profile.phone.includes(s))
      .sort((x, y) => y.profile.memberNo.localeCompare(x.profile.memberNo));
  }, [a, q, filter]);

  if (!a) return <PageSkeleton />;
  const { ctx, v } = a;
  const openRow = openId ? v.byId.get(openId) : undefined;

  return (
    <div className="grid gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div><div className="kicker">Page 1 · Admission</div><h1 className="display text-[40px] sm:text-[52px]">Members</h1></div>
        <div className="flex gap-2"><button className="btn" onClick={() => setImporting(true)}>Import sheet</button><button className="btn btn-primary" onClick={() => setAdmitting(true)}>Admit new member</button></div>
      </header>

      <Panel flush>
        <div className="flex flex-wrap items-center gap-3 border-b-[1.5px] border-dashed border-line-strong p-4">
          <input className="input !w-full sm:!w-80" type="search" placeholder="Search name, member ID or phone" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search members" />
          <div className="flex gap-2" role="group" aria-label="Filter by status">
            {([["all", `All ${v.rows.length}`], ["active", `Active ${v.active}`], ["expired", `Expired ${v.expiredCount}`]] as [Filter, string][]).map(([k, l]) => (
              <button key={k} className="chip" aria-pressed={filter === k} onClick={() => setFilter(k)}>{l}</button>
            ))}
          </div>
        </div>
        {list.length === 0 ? (
          <div className="p-5"><Empty title="No member found" body="Try a different name or ID, or clear the filter." /></div>
        ) : (
          <div className="table-wrap">
            <table className="log-table">
              <thead>
                <tr><th>ID</th><th>Name</th><th>Contact</th><th>Joined</th><th>Expiry</th><th>Type</th><th>Medical note</th><th>Status</th></tr>
              </thead>
              <tbody>
                {list.slice(0, 60).map((r) => (
                  <tr key={r.m.id} className="cursor-pointer" onClick={() => setOpenId(r.m.id)}>
                    <td className="mono whitespace-nowrap">{r.profile.memberNo}</td>
                    <td>
                      <button className="flex items-center gap-2 text-left font-semibold underline-offset-2 hover:underline" onClick={(e) => { e.stopPropagation(); setOpenId(r.m.id); }}>
                        <Initials name={r.m.name} size={30} />{r.m.name}
                      </button>
                    </td>
                    <td className="mono whitespace-nowrap">{fmtPhone(r.profile.phone)}</td>
                    <td className="whitespace-nowrap">{fmtDateYY(r.profile.joinTs)}</td>
                    <td className={`whitespace-nowrap ${r.expired ? "font-semibold text-red" : ""}`}>{fmtDateYY(r.cycle.expiry)}</td>
                    <td>{r.cycle.tier}</td>
                    <td className="max-w-[220px] truncate text-[13px] text-ink-2" title={r.profile.medical}>{r.profile.medical}</td>
                    <td><StatusTag r={r} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {list.length > 60 && <div className="border-t-[1.5px] border-dashed border-line-strong px-5 py-3 text-[13px] text-ink-2">Showing 60 of {list.length}. Search to narrow down.</div>}
      </Panel>

      {importing && <ImportDialog a={a} onClose={() => setImporting(false)} />}
      {admitting && <AdmitDialog a={a} onClose={() => setAdmitting(false)} onDone={(pid) => { setAdmitting(false); if (pid) setReceiptId(pid); }} />}
      {openRow && !paying && !renewing && !receiptId && (
        <MemberFile a={a} row={openRow} onClose={() => setOpenId(null)} onPay={() => setPaying(openRow.m.id)} onRenew={() => setRenewing(openRow.m.id)} onReceipt={setReceiptId} />
      )}
      {paying && <PayDialog v={v} ctx={ctx} memberId={paying} onClose={() => setPaying(null)} onSaved={(pid) => { setPaying(null); setReceiptId(pid); }} />}
      {renewing && <RenewDialog v={v} ctx={ctx} memberId={renewing} onClose={() => setRenewing(null)} onSaved={(pid) => { setRenewing(null); if (pid) setReceiptId(pid); }} />}
      {receiptId && <ReceiptDialog payment={v.payments.find((p) => p.id === receiptId)} v={v} onClose={() => setReceiptId(null)} />}
    </div>
  );
}
