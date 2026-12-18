import type { Persisted } from "./store";
import { TRAINERS, type Member, type PlanTier, type Session } from "./seed";
import { PLAN_PRICES, BRAND } from "./brand";
import { DAY, HOUR, addDays, dayKey, fmtDayShort, fmtINR, startOfDay } from "./dates";
import { hash, pick, rnd } from "./prng";
import { allMembers, baseMembers, daysToRenewal, groupByDay, sessionsOf, type Ctx } from "./selectors";

// ---------- types ----------
export const METHODS = ["UPI", "Cash", "Card"] as const;
export type Method = (typeof METHODS)[number];

export type Profile = { memberNo: string; phone: string; address: string; joinTs: number; medical: string };
export type Cycle = { start: number; expiry: number; tier: PlanTier; price: number; offer?: string };
export type Payment = {
  id: string;
  memberId: string;
  date: number;
  amount: number;
  method: Method;
  cycleStart: number; // which membership period this pays for
  price: number; // total due for that period
  tier: PlanTier;
  receiptNo: string;
  note?: string;
};
export type Expense = { id: string; date: number; category: string; label: string; amount: number };
export type Offer = { id: string; name: string; kind: "percent" | "flat"; value: number; tier: PlanTier | "All"; until: number | null; active: boolean };
export type ReminderLog = { id: string; memberId: string; kind: "expiry" | "pending" | "offer" | "receipt"; at: number; auto: boolean };

export const CYCLE_DAYS: Record<PlanTier, number> = { Monthly: 30, Quarterly: 90, Annual: 365 };
export const PACKAGES: { tier: PlanTier; days: number; price: number; perks: string[] }[] = [
  { tier: "Monthly", days: 30, price: PLAN_PRICES.Monthly.price, perks: ["Full gym floor access", "Basic workout plan", "Locker on request"] },
  { tier: "Quarterly", days: 90, price: PLAN_PRICES.Quarterly.price, perks: ["Everything in Monthly", "Nutrition plan", "1 free trainer check-in a month"] },
  { tier: "Annual", days: 365, price: PLAN_PRICES.Annual.price, perks: ["Everything in Quarterly", "Free locker", "2 guest passes", "Body-scan every quarter"] },
];
export const EXPENSE_CATEGORIES = ["Rent", "Trainer salaries", "Electricity", "Equipment & repairs", "Housekeeping", "Marketing", "Other"];

// ---------- profile (admission data) ----------
const AREAS = ["Andheri East", "Powai", "Goregaon West", "Kandivali", "Malad West", "Borivali", "Thane West", "Vashi", "Bandra East", "Chembur"];
const BUILDINGS = ["Shanti Nagar", "Sai Residency", "Green Park", "Lotus Heights", "Orchid Villa", "Maple Court", "Sunrise Towers", "Harmony CHS"];
const MEDICAL = ["Asthma. Keeps an inhaler in the bag.", "Mild high blood pressure. Check with the doctor before heavy sets.", "Type 2 diabetes. Carries glucose.", "Thyroid, on medication."];
const LIMIT_NOTE: Record<string, string> = {
  knee: "Knee pain. No deep or heavy squats.",
  "lower-back": "Lower back strain. Avoid heavy deadlifts.",
  shoulder: "Shoulder niggle. No overhead pressing.",
  wrist: "Wrist sprain. Use straps, avoid push-ups on palms.",
};

function memberNumber(ctx: Ctx, m: Member): string {
  const over = ctx.store.profiles[m.id]?.memberNo;
  if (over) return over;
  const base = baseMembers(ctx);
  let i = base.findIndex((x) => x.id === m.id);
  if (i < 0) i = base.length + ctx.store.admitted.findIndex((x) => x.id === m.id);
  return `KG-${String(i + 1).padStart(4, "0")}`;
}

export function profileOf(ctx: Ctx, m: Member): Profile {
  const today = startOfDay(ctx.now);
  const id = m.id;
  const phone = `9${100000000 + Math.floor(rnd(`${id}:ph`) * 899999999)}`;
  const address = `${1 + Math.floor(rnd(`${id}:flat`) * 28)}${"ABCD"[Math.floor(rnd(`${id}:wing`) * 4)]}, ${pick(`${id}:bld`, BUILDINGS)}, ${pick(`${id}:area`, AREAS)}, Mumbai`;
  const medical = m.limitations.length
    ? LIMIT_NOTE[m.limitations[0]]
    : rnd(`${id}:med`) < 0.12 ? pick(`${id}:medp`, MEDICAL) : "None declared";
  const base: Profile = { memberNo: memberNumber(ctx, m), phone, address, joinTs: addDays(today, -m.joinedDaysAgo), medical };
  return { ...base, ...ctx.store.profiles[id] };
}

export const fmtPhone = (p: string) => `+91 ${p.slice(0, 5)} ${p.slice(5)}`;

// ---------- membership in force ----------
function seedCycle(ctx: Ctx, base: Member): Cycle {
  const today = startOfDay(ctx.now);
  const days = CYCLE_DAYS[base.tier];
  let expiry: number;
  if (base.blank) expiry = addDays(addDays(today, -base.joinedDaysAgo), days);
  else if (base.lapsedDays >= 11) expiry = addDays(today, -(2 + Math.floor(rnd(`${base.id}:exp`) * 22)));
  else expiry = addDays(today, daysToRenewal(ctx, base));
  return { start: addDays(expiry, -days), expiry, tier: base.tier, price: PLAN_PRICES[base.tier].price };
}

// ---------- seeded payment history ----------
const seedCache = new Map<string, Payment[]>();
function seedPayments(base: Member, cyc: Cycle, joinTs: number, now: number): Payment[] {
  const key = `${base.id}|${cyc.start}|${joinTs}`;
  const hit = seedCache.get(key);
  if (hit) return hit;
  const out: Payment[] = [];
  const method = (id: string): Method => { const r = rnd(`${id}:m`); return r < 0.55 ? "UPI" : r < 0.9 ? "Cash" : "Card"; };
  const make = (id: string, date: number, amount: number, cycleStart: number): Payment => ({
    id, memberId: base.id, date: Math.min(date, now - HOUR), amount, method: method(id), cycleStart,
    price: cyc.price, tier: cyc.tier, receiptNo: `RC-${10000 + (hash(id) % 89999)}`,
  });
  const days = CYCLE_DAYS[cyc.tier];
  const at = (day: number, id: string) => day + Math.floor((9 + rnd(`${id}:t`) * 9) * HOUR);

  if (!base.blank) {
    for (let k = 1; k <= 4; k++) {
      const s = addDays(cyc.start, -k * days);
      if (addDays(s, days) <= joinTs) break;
      const id = `${base.id}-c${k}`;
      out.push(make(id, at(Math.max(s, joinTs), id), cyc.price, s));
    }
  }
  const r = rnd(`${base.id}:pay`);
  const expired = cyc.expiry < startOfDay(now);
  const day = Math.max(cyc.start, joinTs);
  if (base.blank || expired || r >= 0.25) {
    out.push(make(`${base.id}-c0`, at(day, `${base.id}-c0`), cyc.price, cyc.start));
  } else if (r >= 0.2) {
    // nothing paid yet on this period
  } else {
    const part = Math.round((cyc.price * (0.4 + rnd(`${base.id}:frac`) * 0.3)) / 100) * 100;
    if (r < 0.08) {
      const a = Math.round(part / 2 / 100) * 100;
      out.push(make(`${base.id}-c0a`, at(day, `${base.id}-c0a`), a, cyc.start));
      out.push(make(`${base.id}-c0b`, at(addDays(day, 3), `${base.id}-c0b`), part - a, cyc.start));
    } else {
      out.push(make(`${base.id}-c0`, at(day, `${base.id}-c0`), part, cyc.start));
    }
  }
  seedCache.set(key, out);
  return out;
}

// ---------- seeded monthly expenses ----------
function monthStart(ts: number): number {
  const d = new Date(ts);
  return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
}
function seedExpenses(now: number): Expense[] {
  const out: Expense[] = [];
  for (let back = 0; back < 3; back++) {
    const d = new Date(now);
    const start = new Date(d.getFullYear(), d.getMonth() - back, 1).getTime();
    const mk = `${new Date(start).getFullYear()}-${new Date(start).getMonth()}`;
    const jit = (k: string, lo: number, hi: number) => Math.round((lo + rnd(`${mk}:${k}`) * (hi - lo)) / 100) * 100;
    const rows: [string, string, number, number][] = [
      ["Rent", "Premises rent", 1, 40000],
      ["Trainer salaries", "4 coaches, paid on the 28th", 28, 76000],
      ["Electricity", "Electricity bill", 6, jit("el", 14000, 19000)],
      ["Equipment & repairs", "Machine servicing and repairs", 9, jit("eq", 6000, 14000)],
      ["Housekeeping", "Cleaning staff", 2, 8000],
      ["Marketing", "Instagram ads and flyers", 12, jit("mk", 4000, 9000)],
    ];
    rows.forEach(([category, label, day, amount], i) => {
      const date = start + (day - 1) * DAY + 11 * HOUR;
      if (date <= now) out.push({ id: `se-${mk}-${i}`, date, category, label, amount });
    });
  }
  return out;
}

// ---------- the combined admin view ----------
export type Row = {
  m: Member;
  profile: Profile;
  cycle: Cycle;
  expired: boolean;
  daysLeft: number; // negative once expired
  paid: number;
  balance: number;
};
export type PaymentRow = Payment & { name: string; memberNo: string; phone: string; balanceAfter: number; settled: boolean };

export type AdminView = {
  today: number;
  rows: Row[];
  byId: Map<string, Row>;
  payments: PaymentRow[]; // newest first
  expenses: Expense[]; // this month and earlier
  offers: Offer[];
  activeOffers: Offer[];
  monthRevenue: number;
  todayRevenue: number;
  pending: number;
  pendingCount: number;
  monthExpenses: number;
  net: number;
  active: number;
  expiredCount: number;
};

export function buildAdmin(ctx: Ctx): AdminView {
  const today = startOfDay(ctx.now);
  const members = allMembers(ctx);
  const baseById = new Map(baseMembers(ctx).map((m) => [m.id, m]));

  const profiles = new Map<string, Profile>();
  const cycles = new Map<string, Cycle>();
  let payments: Payment[] = [];
  for (const m of members) {
    const p = profileOf(ctx, m);
    profiles.set(m.id, p);
    const base = baseById.get(m.id);
    const seed = base ? seedCycle(ctx, base) : undefined;
    cycles.set(m.id, ctx.store.cycles[m.id] ?? seed!);
    if (base && seed) payments = payments.concat(seedPayments(base, seed, p.joinTs, ctx.now));
  }
  payments = payments.concat(ctx.store.payments);

  const paidBy = new Map<string, number>();
  for (const p of payments) paidBy.set(`${p.memberId}|${p.cycleStart}`, (paidBy.get(`${p.memberId}|${p.cycleStart}`) ?? 0) + p.amount);

  const rows: Row[] = members.map((m) => {
    const cycle = cycles.get(m.id)!;
    const paid = paidBy.get(`${m.id}|${cycle.start}`) ?? 0;
    return {
      m, profile: profiles.get(m.id)!, cycle, paid,
      expired: cycle.expiry < today,
      daysLeft: Math.round((cycle.expiry - today) / DAY),
      balance: Math.max(0, cycle.price - paid),
    };
  });
  const byId = new Map(rows.map((r) => [r.m.id, r]));

  // balance after each payment, in the order they were made
  const asc = payments.slice().sort((a, b) => a.date - b.date);
  const running = new Map<string, number>();
  const withBal = new Map<string, number>();
  for (const p of asc) {
    const k = `${p.memberId}|${p.cycleStart}`;
    const sum = (running.get(k) ?? 0) + p.amount;
    running.set(k, sum);
    withBal.set(p.id, Math.max(0, p.price - sum));
  }
  const pays: PaymentRow[] = payments
    .map((p) => {
      const r = byId.get(p.memberId);
      const balanceAfter = withBal.get(p.id) ?? 0;
      return {
        ...p, name: r?.m.name ?? "Unknown", memberNo: r?.profile.memberNo ?? "", phone: r?.profile.phone ?? "",
        balanceAfter, settled: balanceAfter === 0,
      };
    })
    .sort((a, b) => b.date - a.date);

  const expenses = (ctx.store.hideDemo ? [] : seedExpenses(ctx.now)).concat(ctx.store.expenses).sort((a, b) => b.date - a.date);
  const ms = monthStart(ctx.now);
  const monthRevenue = payments.filter((p) => p.date >= ms).reduce((a, p) => a + p.amount, 0);
  const todayRevenue = payments.filter((p) => p.date >= today).reduce((a, p) => a + p.amount, 0);
  const monthExpenses = expenses.filter((e) => e.date >= ms).reduce((a, e) => a + e.amount, 0);
  const pendingRows = rows.filter((r) => r.balance > 0);
  const offers = ctx.store.offers;

  return {
    today, rows, byId, payments: pays, expenses, offers,
    activeOffers: offers.filter((o) => o.active && (o.until === null || o.until >= today)),
    monthRevenue, todayRevenue, monthExpenses, net: monthRevenue - monthExpenses,
    pending: pendingRows.reduce((a, r) => a + r.balance, 0),
    pendingCount: pendingRows.length,
    active: rows.filter((r) => !r.expired).length,
    expiredCount: rows.filter((r) => r.expired).length,
  };
}

export const inMonth = (ts: number, monthTs: number) => {
  const a = new Date(ts), b = new Date(monthTs);
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
};

// ---------- offers ----------
export function offerApplies(o: Offer, tier: PlanTier) {
  return o.tier === "All" || o.tier === tier;
}
export function priceWithOffer(price: number, o?: Offer | null): number {
  if (!o) return price;
  return o.kind === "percent" ? Math.round(price * (1 - o.value / 100)) : Math.max(0, price - o.value);
}
export const offerLabel = (o: Offer) => (o.kind === "percent" ? `${o.value}% off` : `${fmtINR(o.value)} off`);

export function newCycleFor(row: Row | undefined, tier: PlanTier, today: number, price: number, offer?: Offer | null): Cycle {
  // renewing early continues from the old expiry; renewing after a lapse starts today
  const start = row && row.cycle.expiry >= today ? row.cycle.expiry : today;
  return { start, expiry: addDays(start, CYCLE_DAYS[tier]), tier, price, offer: offer?.name };
}

// ---------- attendance ----------
export type AttMap = Map<string, Map<string, Session[]>>;
export function attendanceMap(ctx: Ctx, members: Member[]): AttMap {
  const out: AttMap = new Map();
  for (const m of members) {
    const by = groupByDay(sessionsOf(ctx, m));
    for (const k of by.keys()) if (ctx.store.attendanceMarks[`${m.id}|${k}`] === "A") by.delete(k);
    out.set(m.id, by);
  }
  return out;
}
export const presentOn = (att: AttMap, memberId: string, dayTs: number) => (att.get(memberId)?.get(dayKey(dayTs))?.length ?? 0) > 0;

// ---------- WhatsApp ----------
export const waLink = (phone: string, text: string) => `https://wa.me/91${phone}?text=${encodeURIComponent(text)}`;
const first = (n: string) => n.split(" ")[0];

export function expiryText(r: Row, offer?: Offer | null): string {
  const f = first(r.m.name);
  const tail = offer ? ` Renew now and get ${offerLabel(offer)} (${offer.name}).` : " Renew at the desk or reply here and we will sort it.";
  if (r.expired) return `Hi ${f}, your ${BRAND.name} membership (${r.profile.memberNo}) expired on ${fmtDayShort(r.cycle.expiry)}.${tail} We miss you at the gym!`;
  if (r.daysLeft === 0) return `Hi ${f}, your ${BRAND.name} membership (${r.profile.memberNo}) expires today.${tail}`;
  return `Hi ${f}, your ${BRAND.name} membership (${r.profile.memberNo}) expires on ${fmtDayShort(r.cycle.expiry)}, in ${r.daysLeft} day${r.daysLeft === 1 ? "" : "s"}.${tail}`;
}
export function pendingText(r: Row): string {
  return `Hi ${first(r.m.name)}, a gentle reminder from ${BRAND.name}: ${fmtINR(r.balance)} is pending on your ${r.cycle.tier} membership (${r.profile.memberNo}). You can pay by UPI or cash at the desk. Thank you!`;
}
export function offerText(r: Row, o: Offer): string {
  return `Hi ${first(r.m.name)}, special offer from ${BRAND.name}: ${o.name}. Renew your ${o.tier === "All" ? "membership" : o.tier + " membership"} and save ${offerLabel(o)}. Reply to this message to claim it.`;
}
export function receiptText(p: PaymentRow): string {
  const left = p.balanceAfter > 0 ? ` Balance pending: ${fmtINR(p.balanceAfter)}.` : " Fully paid. Thank you!";
  return `${BRAND.name} receipt ${p.receiptNo}\nMember: ${p.name} (${p.memberNo})\nPaid: ${fmtINR(p.amount)} by ${p.method} on ${fmtDayShort(p.date)}\nPackage: ${p.tier}.${left}`;
}
export function missText(r: Row, days: number | null): string {
  const gap = days === null ? "a while" : `${days} days`;
  return `Hi ${first(r.m.name)}, it has been ${gap} since we saw you at ${BRAND.name}. Everything okay? Come in this week and we will help you get back on track. Reply here if you want a plan or a timing change.`;
}
