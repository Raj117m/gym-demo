"use client";
import { useMemo, useState } from "react";
import { markAttendance } from "@/lib/store";
import { attendanceMap, presentOn, type AdminView, type AttMap, type Row } from "@/lib/gym";
import {
  DAY, MONTHS_LONG, addDays, dayKey, fmtDayLong, fmtDayShort, fmtDuration, fmtTime, monthGrid, startOfDay,
} from "@/lib/dates";
import { Bars } from "../Charts";
import { Empty, PageSkeleton, Panel, Stat, toast } from "../ui";
import { MemberPicker, StatusTag, dayInput, useAdmin } from "./shared";

type Tab = "register" | "history" | "report";
const monthStartOf = (y: number, m: number) => new Date(y, m, 1).getTime();
const daysIn = (y: number, m: number) => new Date(y, m + 1, 0).getDate();

// days a member attended inside [from, to] and how many days they could have
function countFor(att: AttMap, r: Row, y: number, m: number, today: number) {
  const from = Math.max(monthStartOf(y, m), startOfDay(r.profile.joinTs));
  const to = Math.min(monthStartOf(y, m) + (daysIn(y, m) - 1) * DAY, today);
  if (to < from) return { present: 0, possible: 0 };
  let present = 0;
  const by = att.get(r.m.id);
  for (let d = from; d <= to; d = addDays(d, 1)) if (by?.get(dayKey(d))?.length) present++;
  return { present, possible: Math.round((to - from) / DAY) + 1 };
}

// ---------- 1. daily register ----------
function Register({ v, att, now }: { v: AdminView; att: AttMap; now: number }) {
  const [date, setDate] = useState(dayInput(now));
  const [q, setQ] = useState("");
  const [show, setShow] = useState<"all" | "present" | "absent">("all");
  const day = (() => { const [y, m, d] = date.split("-").map(Number); return new Date(y, m - 1, d).getTime(); })();
  const isToday = day === v.today;
  const rows = v.rows.filter((r) => (!r.expired || presentOn(att, r.m.id, day)) && startOfDay(r.profile.joinTs) <= day);
  const present = rows.filter((r) => presentOn(att, r.m.id, day));
  const s = q.trim().toLowerCase();
  const list = rows
    .filter((r) => (show === "all" ? true : show === "present" ? presentOn(att, r.m.id, day) : !presentOn(att, r.m.id, day)))
    .filter((r) => !s || r.m.name.toLowerCase().includes(s) || r.profile.memberNo.toLowerCase().includes(s));

  return (
    <Panel title={fmtDayLong(day)} kicker={`${present.length} present · ${rows.length - present.length} absent · ${Math.round((present.length / Math.max(1, rows.length)) * 100)}%`} flush right={
      <div className="flex flex-wrap items-center gap-2">
        <button className="btn btn-sm btn-ghost" onClick={() => setDate(dayInput(addDays(day, -1)))} aria-label="Previous day">‹ Prev</button>
        <input className="input !w-auto !min-h-[36px]" type="date" value={date} max={dayInput(now)} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Register date" />
        <button className="btn btn-sm btn-ghost" disabled={isToday} onClick={() => setDate(dayInput(addDays(day, 1)))} aria-label="Next day">Next ›</button>
      </div>
    }>
      <div className="flex flex-wrap items-center gap-3 border-b-[1.5px] border-dashed border-line-strong p-4">
        <input className="input !w-full sm:!w-72" type="search" placeholder="Search name or member ID" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the register" />
        <div className="flex gap-2" role="group" aria-label="Show">
          {([["all", `Everyone ${rows.length}`], ["present", `Present ${present.length}`], ["absent", `Absent ${rows.length - present.length}`]] as [typeof show, string][]).map(([k, l]) => (
            <button key={k} className="chip" aria-pressed={show === k} onClick={() => setShow(k)}>{l}</button>
          ))}
        </div>
      </div>
      {list.length === 0 ? <div className="p-5"><Empty title="Nobody to show" body="Change the filter or the date." /></div> : (
        <div className="table-wrap">
          <table className="log-table">
            <thead><tr><th>ID</th><th>Member</th><th>In</th><th>Out</th><th className="text-right">Mark</th></tr></thead>
            <tbody>
              {list.slice(0, 80).map((r) => {
                const ses = att.get(r.m.id)?.get(dayKey(day)) ?? [];
                const here = ses.length > 0;
                const first = ses[0];
                return (
                  <tr key={r.m.id}>
                    <td className="mono">{r.profile.memberNo}</td>
                    <td className="font-semibold">{r.m.name}</td>
                    <td className="mono">{here ? fmtTime(first.checkIn) : "–"}</td>
                    <td className="mono">{here ? (first.checkOut ? fmtTime(first.checkOut) : isToday ? "inside" : "–") : "–"}</td>
                    <td>
                      <div className="flex justify-end gap-2" role="group" aria-label={`Mark ${r.m.name}`}>
                        <button className="chip !py-1" aria-pressed={here} onClick={() => { if (!here) { markAttendance(r.m.id, day, true, now); toast(`${r.m.name.split(" ")[0]} marked present.`); } }}>Present</button>
                        <button className="chip !py-1" aria-pressed={!here} onClick={() => { if (here) { markAttendance(r.m.id, day, false, now); toast(`${r.m.name.split(" ")[0]} marked absent.`); } }}>Absent</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {list.length > 80 && <div className="border-t-[1.5px] border-dashed border-line-strong px-5 py-3 text-[13px] text-ink-2">Showing 80 of {list.length}. Search to find a member.</div>}
    </Panel>
  );
}

// ---------- 2. member attendance history ----------
function History({ v, att, now }: { v: AdminView; att: AttMap; now: number }) {
  const [id, setId] = useState(v.rows.find((r) => !r.expired)?.m.id ?? "");
  const [ym, setYm] = useState(() => ({ y: new Date(now).getFullYear(), m: new Date(now).getMonth() }));
  const row = v.byId.get(id);
  const by = att.get(id);
  const visits = useMemo(() => {
    if (!by) return [];
    return [...by.values()].flat().sort((x, y) => y.checkIn - x.checkIn);
  }, [by]);
  const grid = monthGrid(ym.y, ym.m);
  const last30 = visits.filter((s) => s.checkIn > now - 30 * DAY).length;
  const thisMonth = row ? countFor(att, row, ym.y, ym.m, v.today) : { present: 0, possible: 0 };
  const go = (n: number) => { const d = new Date(ym.y, ym.m + n, 1); setYm({ y: d.getFullYear(), m: d.getMonth() }); };
  const atNow = ym.y === new Date(now).getFullYear() && ym.m === new Date(now).getMonth();

  return (
    <div className="grid gap-6">
      <Panel title="Pick a member" kicker="Attendance history">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <MemberPicker rows={v.rows} value={id} onChange={setId} />
          {row && <StatusTag r={row} />}
        </div>
      </Panel>
      {row && (
        <>
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Member attendance numbers">
            <Stat label="Total visits" value={visits.length} sub={`since ${fmtDayShort(row.profile.joinTs)}`} />
            <Stat label="Last 30 days" value={last30} tone="green" sub="visits" />
            <Stat label={`${MONTHS_LONG[ym.m]}`} value={`${thisMonth.present}/${thisMonth.possible}`} sub={thisMonth.possible ? `${Math.round((thisMonth.present / thisMonth.possible) * 100)}% of days` : "before joining"} />
            <Stat label="Last visit" value={visits[0] ? fmtDayShort(visits[0].checkIn) : "None"} sub={visits[0] ? fmtTime(visits[0].checkIn) : "No visits yet"} />
          </section>
          <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
            <Panel title={`${MONTHS_LONG[ym.m]} ${ym.y}`} kicker="Calendar" right={<div className="flex gap-2"><button className="btn btn-sm" onClick={() => go(-1)} aria-label="Previous month">‹</button><button className="btn btn-sm" disabled={atNow} onClick={() => go(1)} aria-label="Next month">›</button></div>}>
              <div className="cal-grid mb-1">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} className="cal-dow">{d}</div>)}</div>
              <div className="grid gap-1">
                {grid.map((week, wi) => (
                  <div key={wi} className="cal-grid">
                    {week.map((g) => {
                      const ses = by?.get(dayKey(g.ts));
                      const future = g.ts > v.today;
                      const before = g.ts < startOfDay(row.profile.joinTs);
                      const cls = !g.inMonth ? "cal-out" : ses?.length ? "cal-attended" : future || before ? "cal-pre" : "cal-missed";
                      return (
                        <div key={g.ts} className={`cal-cell ${cls} ${g.ts === v.today ? "cal-today" : ""}`} aria-label={`${fmtDayShort(g.ts)}: ${ses?.length ? "present" : future ? "upcoming" : before ? "before joining" : "absent"}`}>
                          <span className="d">{new Date(g.ts).getDate()}</span>
                          <span className="lbl">{ses?.length ? fmtTime(ses[0].checkIn).replace(" am", "a").replace(" pm", "p") : ""}</span>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
              <p className="mt-3 text-[12px] text-ink-3">Green = came in. Hatched red = absent. Grey = before joining or still to come.</p>
            </Panel>
            <Panel title="Recent visits" kicker="Check-in log" flush>
              {visits.length === 0 ? <p className="p-5 text-ink-2">No visits recorded yet.</p> : (
                <div className="table-wrap max-h-[430px] overflow-y-auto">
                  <table className="log-table">
                    <thead><tr><th>Date</th><th>In</th><th>Out</th><th className="text-right">Time</th></tr></thead>
                    <tbody>
                      {visits.slice(0, 25).map((s) => (
                        <tr key={s.id}><td>{fmtDayShort(s.checkIn)}</td><td className="mono">{fmtTime(s.checkIn)}</td><td className="mono">{s.checkOut ? fmtTime(s.checkOut) : "inside"}</td><td className="mono text-right">{s.checkOut ? fmtDuration(s.checkOut - s.checkIn) : "–"}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}

// ---------- 3. monthly report ----------
function Report({ v, att, now }: { v: AdminView; att: AttMap; now: number }) {
  const [ym, setYm] = useState(() => ({ y: new Date(now).getFullYear(), m: new Date(now).getMonth() }));
  const go = (n: number) => { const d = new Date(ym.y, ym.m + n, 1); setYm({ y: d.getFullYear(), m: d.getMonth() }); };
  const atNow = ym.y === new Date(now).getFullYear() && ym.m === new Date(now).getMonth();
  const total = daysIn(ym.y, ym.m);
  const elapsed = atNow ? new Date(now).getDate() : total;

  const data = useMemo(() => {
    const perMember = v.rows.map((r) => ({ r, ...countFor(att, r, ym.y, ym.m, v.today) })).filter((x) => x.possible > 0);
    const daily = Array.from({ length: total }, (_, i) => {
      const ts = monthStartOf(ym.y, ym.m) + i * DAY;
      if (ts > v.today) return 0;
      return v.rows.filter((r) => att.get(r.m.id)?.get(dayKey(ts))?.length).length;
    });
    return { perMember: perMember.sort((x, y) => y.present - x.present), daily };
  }, [v, att, ym, total]);

  const visits = data.daily.reduce((a, b) => a + b, 0);
  const busiestIdx = data.daily.indexOf(Math.max(...data.daily));
  const never = data.perMember.filter((x) => x.present === 0 && !x.r.expired).length;
  const avg = elapsed ? Math.round(visits / elapsed) : 0;

  function csv() {
    const lines = [["Member ID", "Name", "Days present", "Days possible", "Percent"].join(",")].concat(
      data.perMember.map((x) => [x.r.profile.memberNo, `"${x.r.m.name}"`, x.present, x.possible, Math.round((x.present / x.possible) * 100)].join(",")),
    );
    const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url; a.download = `attendance-${ym.y}-${String(ym.m + 1).padStart(2, "0")}.csv`; a.click();
    URL.revokeObjectURL(url);
    toast("Report downloaded.");
  }

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button className="btn btn-sm" onClick={() => go(-1)} aria-label="Previous month">‹</button>
          <div className="display min-w-[190px] text-center text-[28px]">{MONTHS_LONG[ym.m]} {ym.y}</div>
          <button className="btn btn-sm" disabled={atNow} onClick={() => go(1)} aria-label="Next month">›</button>
        </div>
        <button className="btn btn-sm btn-primary" onClick={csv}>Download report (CSV)</button>
      </div>
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Month totals">
        <Stat label="Total visits" value={visits} sub={`in ${elapsed} day${elapsed === 1 ? "" : "s"}`} />
        <Stat label="Average a day" value={avg} sub="members per day" />
        <Stat label="Busiest day" value={visits ? fmtDayShort(monthStartOf(ym.y, ym.m) + busiestIdx * DAY) : "–"} sub={visits ? `${data.daily[busiestIdx]} members` : "No visits"} />
        <Stat label="No visits at all" value={never} tone={never ? "red" : "green"} sub="active members" />
      </section>
      <Panel title="Footfall by day" kicker="Members in each day">
        <Bars values={data.daily} labels={data.daily.map((_, i) => `${i + 1} ${MONTHS_LONG[ym.m].slice(0, 3)}`)} highlight={atNow ? new Date(now).getDate() - 1 : undefined} label={`Members in the gym each day of ${MONTHS_LONG[ym.m]}`} />
        <div className="mono mt-1 flex justify-between text-[11px] text-ink-3"><span>1</span><span>{Math.round(total / 2)}</span><span>{total}</span></div>
      </Panel>
      <Panel title="Member report" kicker="Days attended" flush>
        <div className="table-wrap">
          <table className="log-table">
            <thead><tr><th>ID</th><th>Member</th><th className="text-right">Days present</th><th className="w-[28%]">Attendance</th><th className="text-right">Rate</th></tr></thead>
            <tbody>
              {data.perMember.slice(0, 60).map((x) => {
                const pct = Math.round((x.present / x.possible) * 100);
                return (
                  <tr key={x.r.m.id}>
                    <td className="mono">{x.r.profile.memberNo}</td><td className="font-semibold">{x.r.m.name}</td>
                    <td className="mono text-right">{x.present} / {x.possible}</td>
                    <td><div className="h-2.5 rounded-full border border-ink bg-[var(--paper)]"><div className="h-full rounded-full" style={{ width: `${pct}%`, background: pct >= 60 ? "var(--green)" : pct >= 30 ? "var(--yellow)" : "var(--red)" }} /></div></td>
                    <td className="mono text-right font-bold">{pct}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {data.perMember.length > 60 && <div className="border-t-[1.5px] border-dashed border-line-strong px-5 py-3 text-[13px] text-ink-2">Top 60 of {data.perMember.length}. The CSV has everyone.</div>}
      </Panel>
    </div>
  );
}

export default function AttendancePage() {
  const a = useAdmin();
  const [tab, setTab] = useState<Tab>("register");
  const att = useMemo(() => (a ? attendanceMap(a.ctx, a.v.rows.map((r) => r.m)) : null), [a]);
  if (!a || !att) return <PageSkeleton />;
  const { ctx, v } = a;
  return (
    <div className="grid gap-6">
      <header><div className="kicker">Page 4 · Attendance</div><h1 className="display text-[40px] sm:text-[52px]">Attendance</h1></header>
      <div className="tabs w-fit" role="tablist" aria-label="Attendance views">
        {([["register", "Daily register"], ["history", "Member history"], ["report", "Monthly report"]] as [Tab, string][]).map(([k, l]) => (
          <button key={k} role="tab" className="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>
      {tab === "register" && <Register v={v} att={att} now={ctx.now} />}
      {tab === "history" && <History v={v} att={att} now={ctx.now} />}
      {tab === "report" && <Report v={v} att={att} now={ctx.now} />}
    </div>
  );
}
