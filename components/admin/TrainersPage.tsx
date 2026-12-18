"use client";
import Link from "next/link";
import { useState } from "react";
import { fmtPhone } from "@/lib/gym";
import { daysSinceLastVisit, sessionsOf } from "@/lib/selectors";
import { TRAINERS } from "@/lib/seed";
import { Empty, PageSkeleton, Panel } from "../ui";
import { StatusTag, useAdmin } from "./shared";

// Two trainers, one tap each: only that trainer's clients show.
export default function TrainersPage() {
  const a = useAdmin();
  const [pick, setPick] = useState(TRAINERS[0].id);
  if (!a) return <PageSkeleton />;
  const { ctx, v } = a;
  const mine = v.rows.filter((r) => r.m.trainerId === pick);
  const trainer = TRAINERS.find((t) => t.id === pick)!;

  return (
    <div className="grid gap-6">
      <header>
        <div className="kicker">Trainers</div>
        <h1 className="display text-[36px] sm:text-[48px]">Pick a trainer</h1>
      </header>
      <div className="grid gap-3 sm:grid-cols-2" role="group" aria-label="Trainers">
        {TRAINERS.map((t) => {
          const n = v.rows.filter((r) => r.m.trainerId === t.id).length;
          return (
            <button key={t.id} type="button" className="panel panel-pad text-left" aria-pressed={pick === t.id}
              style={pick === t.id ? { background: "var(--ink)", color: "var(--cream)" } : undefined} onClick={() => setPick(t.id)}>
              <div className="kicker" style={pick === t.id ? { color: "var(--gold)" } : undefined}>Trainer</div>
              <div className="display mt-1 text-[28px]">{t.name.replace("Coach ", "")}</div>
              <div className="text-[14px] opacity-80">{n} client{n === 1 ? "" : "s"}</div>
            </button>
          );
        })}
      </div>
      <Panel title={`${trainer.name.replace("Coach ", "")}'s clients`} kicker={`${mine.length} assigned`} flush>
        {mine.length === 0 ? (
          <div className="p-5"><Empty title="No clients yet" body="Assign new members to this trainer from the Today page." /></div>
        ) : (
          <ul className="divide-y-[1.5px] divide-dashed divide-line-strong">
            {mine.map((r) => {
              const since = daysSinceLastVisit(ctx, sessionsOf(ctx, r.m));
              return (
                <li key={r.m.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="font-bold">{r.m.name}</div>
                    <div className="text-[13px] text-ink-2">{r.cycle.tier} · {fmtPhone(r.profile.phone)} · {since === null ? "no visit recorded" : since === 0 ? "here today" : `last seen ${since}d ago`}</div>
                  </div>
                  <StatusTag r={r} />
                  <Link href={`/client?id=${r.m.id}&from=trainer`} className="btn btn-sm">Open</Link>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}
