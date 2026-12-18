"use client";
import { useState } from "react";
import { admitMember, importMembers, savePlan } from "@/lib/store";
import { DIRECTORY_URL, lookupNumber, rowToLine } from "@/lib/directory";
import { parseSheet } from "@/lib/importSheet";
import { beginnerPlan } from "@/lib/beginner";
import { cleanPhone, memberByPhone, saveSession, validPhone } from "@/lib/auth";
import { CYCLE_DAYS, fmtPhone } from "@/lib/gym";
import { PLAN_PRICES } from "@/lib/brand";
import { TRAINERS, type Member } from "@/lib/seed";
import { allMembers, type Ctx } from "@/lib/selectors";
import { addDays, startOfDay } from "@/lib/dates";
import { toast } from "./ui";

// Mobile number sign-in. A known number opens that member's file; a new number
// asks for a name and joins the gym as a new member with a pending first payment.
export default function MemberLogin({ ctx, scanned }: { ctx: Ctx; scanned: boolean }) {
  const [phone, setPhone] = useState("");
  const [step, setStep] = useState<"phone" | "new">("phone");
  const [name, setName] = useState("");
  const [sex, setSex] = useState<"male" | "female">("male");
  const [err, setErr] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);

  async function next(e: React.FormEvent) {
    e.preventDefault();
    const p = cleanPhone(phone);
    if (!validPhone(p)) return setErr("Enter your 10 digit mobile number. It starts with 6, 7, 8 or 9.");
    setErr(null);
    if (memberByPhone(ctx, p)) {
      saveSession(p);
      toast("Signed in. This number is saved on this phone.");
      return;
    }
    if (DIRECTORY_URL) {
      // Real gym: only numbers on the owner's member sheet get in. No self sign-up.
      setBusy(true);
      const row = await lookupNumber(p);
      setBusy(false);
      if (row === "error") return setErr("Could not reach the gym's member list. Check your internet and try again.");
      if (!row) return setErr("This number is not a member yet. Ask the front desk to add it.");
      const parsed = parseSheet(rowToLine(row), new Set(), ctx.now, 0, "UPI");
      if (parsed.items.length === 0) return setErr("Your membership plan is not set up yet. Ask the front desk.");
      importMembers(parsed.items, true);
      saveSession(p);
      toast(`Welcome, ${row.name.split(" ")[0]}. This number is saved on this phone.`);
      return;
    }
    setPhone(p);
    setStep("new");
  }

  function join(e: React.FormEvent) {
    e.preventDefault();
    const p = cleanPhone(phone);
    if (name.trim().length < 2) return setErr("Enter your name.");
    const today = startOfDay(ctx.now);
    const id = `m-${Date.now().toString(36)}`;
    const rows = allMembers(ctx).length;
    const member: Member = {
      id, name: name.trim(), sex, age: 25, heightCm: sex === "male" ? 172 : 160, weightKg: sex === "male" ? 70 : 58,
      tier: "Monthly", joinedDaysAgo: 0, renewsInDays: 30, trainerId: TRAINERS[rows % TRAINERS.length].id,
      goal: "general", experience: "never", daysPerWeek: 3, limitations: [], attendance: 0, hour: 18, lapsedDays: 0,
      persona: false, blank: true, seedNutrition: false, diet: "veg",
    };
    admitMember(
      member,
      { memberNo: `KG-${String(rows + 1).padStart(4, "0")}`, phone: p, address: "Not given yet", joinTs: today, medical: "None declared" },
      { start: today, expiry: addDays(today, CYCLE_DAYS.Monthly), tier: "Monthly", price: PLAN_PRICES.Monthly.price },
      null,
    );
    savePlan(id, beginnerPlan(1));
    saveSession(p);
    toast(`Welcome, ${member.name.split(" ")[0]}. Your beginner routine is ready. The front desk will take your first payment.`);
  }

  return (
    <div className="mx-auto max-w-md pt-4 sm:pt-10">
      <div className="panel panel-pad">
        <div className="kicker">{scanned ? "Door scan" : "Members"}</div>
        <h1 className="display mt-1 text-[34px]">{step === "phone" ? "Sign in with your number" : "Welcome. Who are you?"}</h1>
        <p className="muted mt-2 text-[15px]">
          {step === "phone"
            ? scanned
              ? "Enter your mobile number and you are checked in. The number is saved on this phone, so next time one scan is enough."
              : "Your mobile number is your login. It is saved on this phone, and it opens your own plan, attendance, payments and receipts."
            : `${fmtPhone(phone)} is not a member yet. Tell us your name to join. The front desk will take your first payment.`}
        </p>

        {step === "phone" ? (
          <form onSubmit={next} className="mt-5 grid gap-4">
            <label className="block">
              <span className="field-label">Mobile number</span>
              <div className="flex items-stretch gap-2">
                <span className="input !w-auto shrink-0 select-none font-bold">+91</span>
                <input
                  className="input"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  placeholder="10 digit mobile"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/[^\d]/g, "").slice(0, 10))}
                  autoFocus
                />
              </div>
            </label>
            {err && <p role="alert" className="text-[14px] font-bold text-red">{err}</p>}
            <button className="btn btn-primary btn-xl" type="submit" disabled={busy}>{busy ? "Checking" : "Continue"}</button>
          </form>
        ) : (
          <form onSubmit={join} className="mt-5 grid gap-4">
            <label className="block">
              <span className="field-label">Your name</span>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" autoFocus />
            </label>
            <div className="flex gap-2" role="group" aria-label="Gender">
              {(["male", "female"] as const).map((x) => (
                <button key={x} type="button" className="chip" aria-pressed={sex === x} onClick={() => setSex(x)}>{x === "male" ? "Male" : "Female"}</button>
              ))}
            </div>
            {err && <p role="alert" className="text-[14px] font-bold text-red">{err}</p>}
            <button className="btn btn-primary btn-xl" type="submit">Join and sign in</button>
            <button className="btn btn-ghost" type="button" onClick={() => { setStep("phone"); setErr(null); }}>Use a different number</button>
          </form>
        )}
      </div>
    </div>
  );
}
