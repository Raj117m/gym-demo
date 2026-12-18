import { TRAINERS, type Member, type PlanTier } from "./seed";
import { cleanPhone, validPhone } from "./auth";
import type { ImportItem } from "./store";
import { startOfDay } from "./dates";

// Reads rows copied from the gym's member sheet (tab or comma separated).
// Columns: NAMES, MOBILE NO, JOINING, EXPIRY, DURATION, AMOUNT, Bal Amount, Mark.
export type Parsed = { items: ImportItem[]; skipped: { line: string; why: string }[]; noPhone: string[]; duplicates: number };

function splitLine(l: string): string[] {
  if (l.includes("\t")) return l.split("\t").map((c) => c.trim());
  const out: string[] = [];
  let cur = "", q = false;
  for (const ch of l) {
    if (ch === '"') q = !q;
    else if (ch === "," && !q) { out.push(cur.trim()); cur = ""; } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

function parseDate(s: string): number | null {
  const m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(s.trim());
  if (!m) return null;
  const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  return isNaN(d.getTime()) ? null : d.getTime();
}

const money = (s: string) => {
  const m = /\d[\d,]*/.exec(s ?? "");
  return m ? Number(m[0].replace(/,/g, "")) : 0;
};

function addMonths(ts: number, n: number) {
  const d = new Date(ts);
  d.setMonth(d.getMonth() + n);
  return d.getTime();
}

export function parseSheet(text: string, existingPhones: Set<string>, now: number, startIndex: number, method: "UPI" | "Cash" | "Card"): Parsed {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  const res: Parsed = { items: [], skipped: [], noPhone: [], duplicates: 0 };
  const today = startOfDay(now);
  const seen = new Set(existingPhones);
  let n = 0;
  for (const line of lines) {
    const c = splitLine(line);
    const name = (c[0] ?? "").replace(/\s+/g, " ").trim();
    if (!name || /^names?$/i.test(name)) continue;
    const phone = cleanPhone(c[1] ?? "");
    const months = Number(/(\d+)\s*months?/i.exec(c[4] ?? "")?.[1] ?? 0);
    if (!months) { res.skipped.push({ line: name, why: /balance/i.test(c[4] ?? "") ? "balance payment only, no plan" : "no duration" }); continue; }
    if (validPhone(phone) && seen.has(phone)) { res.duplicates++; continue; }
    if (validPhone(phone)) seen.add(phone); else res.noPhone.push(name);

    const joinTs = parseDate(c[2] ?? "") ?? today;
    const expiry = parseDate(c[3] ?? "") ?? addMonths(joinTs, months);
    const paid = money(c[5] ?? "");
    const bal = money(c[6] ?? "");
    const tier: PlanTier = months <= 1 ? "Monthly" : months <= 6 ? "Quarterly" : "Annual";
    const price = paid + bal;
    const id = validPhone(phone) ? `m-p${phone}` : `m-imp-${(startIndex + n).toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const sex = "male";
    const member: Member = {
      id, name, sex, age: 25, heightCm: 172, weightKg: 70, tier,
      joinedDaysAgo: Math.max(0, Math.round((today - joinTs) / 86400000)), renewsInDays: 30,
      trainerId: TRAINERS[(startIndex + n) % TRAINERS.length].id, goal: "general", experience: "never", daysPerWeek: 3,
      limitations: [], attendance: 0, hour: 18, lapsedDays: 0, persona: false, blank: true, seedNutrition: false, diet: "veg",
    };
    res.items.push({
      member,
      profile: { phone: validPhone(phone) ? phone : "", address: "Not given yet", joinTs, medical: "None declared" },
      cycle: { start: joinTs, expiry, tier, price },
      payment: paid > 0 ? { memberId: id, date: joinTs, amount: paid, method, cycleStart: joinTs, price, tier, note: "Imported from sheet" } : null,
    });
    n++;
  }
  return res;
}
