"use client";
import { useMemo, useState } from "react";
import { importMembers } from "@/lib/store";
import { parseSheet } from "@/lib/importSheet";
import { METHODS, type Method } from "@/lib/gym";
import { fmtINR } from "@/lib/dates";
import { Modal, toast } from "../ui";
import type { AdminCtx } from "./shared";

// Owner-only import of the gym's member sheet. Everything stays in this browser; nothing is uploaded anywhere.
export default function ImportDialog({ a, onClose }: { a: AdminCtx; onClose: () => void }) {
  const { ctx } = a;
  const [text, setText] = useState("");
  const [method, setMethod] = useState<Method>("UPI");
  const [hideDemo, setHideDemo] = useState(true);

  const existing = useMemo(() => new Set(a.v.rows.map((r) => r.profile.phone)), [a.v.rows]);
  const parsed = useMemo(
    () => (text.trim() ? parseSheet(text, existing, ctx.now, a.v.rows.length, method) : null),
    [text, existing, ctx.now, a.v.rows.length, method],
  );
  const paid = parsed?.items.reduce((s, i) => s + (i.payment?.amount ?? 0), 0) ?? 0;
  const owed = parsed?.items.reduce((s, i) => s + Math.max(0, i.cycle.price - (i.payment?.amount ?? 0)), 0) ?? 0;

  async function onFile(f: File | undefined) {
    if (!f) return;
    setText(await f.text());
  }

  function go() {
    if (!parsed || parsed.items.length === 0) return;
    importMembers(parsed.items, hideDemo);
    toast(`${parsed.items.length} members imported.`);
    onClose();
  }

  return (
    <Modal title="Import member sheet" kicker="Stays on this device" onClose={onClose} maxWidth={720}>
      <div className="grid gap-4">
        <p className="muted text-[14px]">
          Open your sheet, select all the rows, copy, and paste them below. Or choose a CSV file. Columns: Names, Mobile no, Joining, Expiry, Duration, Amount, Bal Amount, Mark. The data is kept in this browser only. It is not sent or published anywhere.
        </p>
        <textarea className="input mono !text-[12px]" rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste the rows here" />
        <div className="flex flex-wrap items-center gap-3">
          <label className="btn btn-sm cursor-pointer">
            Choose CSV file
            <input type="file" accept=".csv,.tsv,.txt,text/csv" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
          </label>
          <div className="flex items-center gap-2 text-[13px]">
            <span className="kicker">Paid by</span>
            {METHODS.map((m) => <button key={m} type="button" className="chip" aria-pressed={method === m} onClick={() => setMethod(m)}>{m}</button>)}
          </div>
        </div>
        <label className="flex items-start gap-2 text-[14px]">
          <input type="checkbox" className="mt-1" checked={hideDemo} onChange={(e) => setHideDemo(e.target.checked)} />
          <span>Hide the made-up demo members, so only your real members show.</span>
        </label>

        {parsed && (
          <div className="panel-flat p-3 text-[14px]">
            <div><b>{parsed.items.length}</b> members ready · collected <b>{fmtINR(paid)}</b> · balance owed <b>{fmtINR(owed)}</b></div>
            {parsed.duplicates > 0 && <div className="text-ink-2">{parsed.duplicates} already in the app (same number), left out.</div>}
            {parsed.noPhone.length > 0 && <div className="text-ink-2">No valid number, add it in their file so they can sign in: {parsed.noPhone.join(", ")}.</div>}
            {parsed.skipped.length > 0 && <div className="text-ink-2">Skipped: {parsed.skipped.map((s) => `${s.line} (${s.why})`).join(", ")}.</div>}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-primary" disabled={!parsed || parsed.items.length === 0} onClick={go}>Import {parsed?.items.length ?? 0} members</button>
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </Modal>
  );
}
