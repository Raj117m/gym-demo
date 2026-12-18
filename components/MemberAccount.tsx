"use client";
import { useMemo, useState } from "react";
import { buildAdmin, fmtPhone, type PaymentRow } from "@/lib/gym";
import { fmtDateYY, fmtDayShort, fmtINR } from "@/lib/dates";
import type { Ctx } from "@/lib/selectors";
import { Empty, Panel } from "./ui";
import { ReceiptDialog, StatusTag } from "./admin/shared";

// The member's own file: membership, balance, payments and receipts.
export default function MemberAccount({ ctx, memberId }: { ctx: Ctx; memberId: string }) {
  const v = useMemo(() => buildAdmin(ctx), [ctx]);
  const row = v.byId.get(memberId);
  const [open, setOpen] = useState<PaymentRow | undefined>();
  if (!row) return null;
  const mine = v.payments.filter((p) => p.memberId === memberId);

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_1.2fr]">
      <Panel title="My membership" kicker={row.profile.memberNo} right={<StatusTag r={row} />}>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-[14px]">
          <div><dt className="kicker">Package</dt><dd className="font-bold">{row.cycle.tier}</dd></div>
          <div><dt className="kicker">Fee</dt><dd className="font-bold">{fmtINR(row.cycle.price)}</dd></div>
          <div><dt className="kicker">Joined</dt><dd className="font-bold">{fmtDayShort(row.profile.joinTs)}</dd></div>
          <div><dt className="kicker">Expires</dt><dd className="font-bold">{fmtDayShort(row.cycle.expiry)}</dd></div>
          <div><dt className="kicker">Paid this cycle</dt><dd className="font-bold">{fmtINR(row.paid)}</dd></div>
          <div><dt className="kicker">Balance to pay</dt><dd className={`font-bold ${row.balance > 0 ? "text-red" : ""}`}>{fmtINR(row.balance)}</dd></div>
          <div className="col-span-2"><dt className="kicker">Contact</dt><dd className="font-bold">{fmtPhone(row.profile.phone)}</dd></div>
          <div className="col-span-2"><dt className="kicker">Medical note</dt><dd>{row.profile.medical}</dd></div>
        </dl>
        <p className="muted mt-4 text-[13px]">
          {row.expired ? "Your membership has expired. Ask the front desk to renew it." : row.balance > 0 ? "Pay the balance at the front desk by UPI or cash. A receipt appears here." : "You are all paid up."}
        </p>
      </Panel>

      <Panel title="Payments and receipts" kicker={`${mine.length} payment${mine.length === 1 ? "" : "s"}`} flush>
        {mine.length === 0 ? (
          <Empty title="No payments yet" body="When the front desk records a payment, its receipt shows up here." />
        ) : (
          <ul className="divide-y divide-line">
            {mine.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-[14px]">
                <span className="mono w-[84px] text-ink-3">{fmtDateYY(p.date)}</span>
                <span className="font-bold">{fmtINR(p.amount)}</span>
                <span className="text-ink-2">{p.method} · {p.receiptNo}</span>
                <span className={`tag ${p.settled ? "tag-green" : "tag-yellow"}`}>{p.settled ? "Paid in full" : `Balance ${fmtINR(p.balanceAfter)}`}</span>
                <button className="btn btn-sm ml-auto" onClick={() => setOpen(p)}>Receipt</button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {open && <ReceiptDialog payment={open} v={v} onClose={() => setOpen(undefined)} />}
    </div>
  );
}
