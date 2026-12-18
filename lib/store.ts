"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { NutritionPlan, TrainingPlan } from "./types";
import type { Member, Session } from "./seed";
import type { Cycle, Expense, Method, Offer, Payment, Profile, ReminderLog } from "./gym";
import { dayKey } from "./dates";

export type SetEntry = { done: boolean; load?: number };
export type WorkoutLog = {
  id: string;
  memberId: string;
  day: string;
  planSessionId: string;
  exerciseId: string;
  sets: SetEntry[];
  at: number;
};
export type Message = {
  id: string;
  memberId: string;
  fromName: string;
  fromRole: "trainer" | "owner";
  body: string;
  at: number;
  read: boolean;
};
export type WeightLog = { memberId: string; day: string; kg: number };

export type Persisted = {
  v: 3;
  sessions: Session[];
  plans: Record<string, TrainingPlan>;
  nutrition: Record<string, NutritionPlan>;
  logs: WorkoutLog[];
  weights: WeightLog[];
  messages: Message[];
  assignments: Record<string, string>; // signupId -> trainerId
  reminders: string[]; // memberIds already reminded
  // ---- gym admin ----
  admitted: Member[]; // members admitted through the admission form
  profiles: Record<string, Partial<Profile>>; // contact, address, medical note, id overrides
  cycles: Record<string, Cycle>; // membership in force, set on admission and renewal
  payments: Payment[];
  expenses: Expense[];
  offers: Offer[];
  attendanceMarks: Record<string, "A">; // "memberId|day" marked absent in the register
  reminderLog: ReminderLog[];
  autoAlerts: boolean;
  hideDemo: boolean; // true once the real member sheet is imported: the made-up demo members are hidden
};

const KEY = "kilo-demo-v3";
const OLD_KEY = "kilo-demo-v2";
let cache: Persisted | null = null;
const listeners = new Set<() => void>();

const DEFAULT_OFFERS: Offer[] = [
  { id: "o1", name: "Early bird: 10% off", kind: "percent", value: 10, tier: "All", until: null, active: true },
  { id: "o2", name: "Refer a friend: ₹300 off", kind: "flat", value: 300, tier: "All", until: null, active: true },
  { id: "o3", name: "Annual saver: ₹2,000 off", kind: "flat", value: 2000, tier: "Annual", until: null, active: true },
  { id: "o4", name: "Winter comeback: 15% off", kind: "percent", value: 15, tier: "Quarterly", until: null, active: false },
];

function initial(): Persisted {
  return {
    v: 3, sessions: [], plans: {}, nutrition: {}, logs: [], weights: [], messages: [], assignments: {}, reminders: [],
    admitted: [], profiles: {}, cycles: {}, payments: [], expenses: [], offers: DEFAULT_OFFERS,
    attendanceMarks: {}, reminderLog: [], autoAlerts: true, hideDemo: false,
  };
}

function read(): Persisted {
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(KEY) ?? window.localStorage.getItem(OLD_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Persisted>;
      // v2 saves carry over: the new admin fields start from their defaults
      if (parsed && (parsed.v === 3 || parsed.v === (2 as number))) {
        cache = { ...initial(), ...parsed, v: 3 };
        return cache;
      }
    }
  } catch {
    // storage blocked or corrupt: fall through to an in-memory store
  }
  cache = initial();
  return cache;
}

function commit(next: Persisted) {
  cache = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // keep working in memory
  }
  listeners.forEach((l) => l());
}

function update(fn: (s: Persisted) => Persisted) {
  commit(fn(read()));
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY || e.key === null) {
      cache = null;
      cb();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

const getSnapshot = (): Persisted => read();
const getServerSnapshot = (): Persisted | null => null;

export function useStore(): Persisted | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function useNow(intervalMs = 15000): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

const uid = (p: string) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

// ---------- actions ----------
export function checkIn(memberId: string) {
  update((s) => {
    if (s.sessions.some((x) => x.memberId === memberId && x.checkOut === null)) return s;
    const session: Session = { id: uid("app"), memberId, checkIn: Date.now(), checkOut: null, source: "app" };
    return { ...s, sessions: [...s.sessions, session] };
  });
}

// A visit counts only after 30 minutes inside, so a check in and straight out cannot log a workout.
export const MIN_STAY_MS = 30 * 60 * 1000;

export function checkOut(memberId: string) {
  update((s) => ({
    ...s,
    sessions: s.sessions.map((x) =>
      x.memberId === memberId && x.checkOut === null && Date.now() - x.checkIn >= MIN_STAY_MS ? { ...x, checkOut: Date.now() } : x,
    ),
  }));
}

export function savePlan(memberId: string, plan: TrainingPlan) {
  update((s) => ({ ...s, plans: { ...s.plans, [memberId]: plan } }));
}

export function saveNutrition(memberId: string, plan: NutritionPlan) {
  update((s) => ({ ...s, nutrition: { ...s.nutrition, [memberId]: plan } }));
}

export function setLogEntry(
  memberId: string,
  planSessionId: string,
  exerciseId: string,
  totalSets: number,
  index: number,
  patch: Partial<SetEntry>,
) {
  const day = dayKey(Date.now());
  update((s) => {
    const existing = s.logs.find(
      (l) => l.memberId === memberId && l.day === day && l.planSessionId === planSessionId && l.exerciseId === exerciseId,
    );
    const base: WorkoutLog = existing ?? {
      id: uid("log"), memberId, day, planSessionId, exerciseId,
      sets: Array.from({ length: totalSets }, () => ({ done: false })),
      at: Date.now(),
    };
    const sets = base.sets.slice();
    while (sets.length < totalSets) sets.push({ done: false });
    sets[index] = { ...sets[index], ...patch };
    const next: WorkoutLog = { ...base, sets, at: Date.now() };
    return { ...s, logs: existing ? s.logs.map((l) => (l.id === existing.id ? next : l)) : [...s.logs, next] };
  });
}

export function logWeight(memberId: string, kg: number) {
  const day = dayKey(Date.now());
  update((s) => ({
    ...s,
    weights: [...s.weights.filter((w) => !(w.memberId === memberId && w.day === day)), { memberId, day, kg }],
  }));
}

export function sendMessage(m: { memberId: string; fromName: string; fromRole: "trainer" | "owner"; body: string }) {
  update((s) => ({
    ...s,
    messages: [...s.messages, { id: uid("msg"), ...m, at: Date.now(), read: false }],
  }));
}

export function markMessagesRead(memberId: string) {
  update((s) => ({
    ...s,
    messages: s.messages.map((m) => (m.memberId === memberId && !m.read ? { ...m, read: true } : m)),
  }));
}

export function assignSignup(signupId: string, trainerId: string) {
  update((s) => ({ ...s, assignments: { ...s.assignments, [signupId]: trainerId } }));
}

export function sendReminders(memberIds: string[], fromName: string, body: string) {
  update((s) => {
    const fresh = memberIds.filter((id) => !s.reminders.includes(id));
    const now = Date.now();
    return {
      ...s,
      reminders: [...s.reminders, ...fresh],
      messages: [
        ...s.messages,
        ...fresh.map((memberId) => ({
          id: uid("msg"), memberId, fromName, fromRole: "owner" as const, body, at: now, read: false,
        })),
      ],
    };
  });
}

export function resetDemo() {
  try {
    window.localStorage.removeItem(KEY);
    window.localStorage.removeItem(OLD_KEY);
  } catch {
    // ignore
  }
  commit(initial());
}

// ---------- gym admin actions ----------
export function admitMember(member: Member, profile: Profile, cycle: Cycle, payment: Omit<Payment, "id" | "receiptNo"> | null): Payment | null {
  const s = read();
  const full = payment ? ({ ...payment, id: uid("pay"), receiptNo: `RC-${100001 + s.payments.length}` } as Payment) : null;
  commit({
    ...s,
    admitted: [...s.admitted, member],
    profiles: { ...s.profiles, [member.id]: profile },
    cycles: { ...s.cycles, [member.id]: cycle },
    payments: full ? [...s.payments, full] : s.payments,
  });
  return full;
}

export function updateProfile(memberId: string, patch: Partial<Profile>) {
  update((s) => ({ ...s, profiles: { ...s.profiles, [memberId]: { ...s.profiles[memberId], ...patch } } }));
}

export function addPayment(p: Omit<Payment, "id" | "receiptNo">): Payment {
  const s = read();
  const full: Payment = { ...p, id: uid("pay"), receiptNo: `RC-${100001 + s.payments.length}` };
  commit({ ...s, payments: [...s.payments, full] });
  return full;
}

export function renewMember(memberId: string, cycle: Cycle, payment: Omit<Payment, "id" | "receiptNo"> | null): Payment | null {
  const s = read();
  const full = payment ? ({ ...payment, id: uid("pay"), receiptNo: `RC-${100001 + s.payments.length}` } as Payment) : null;
  commit({ ...s, cycles: { ...s.cycles, [memberId]: cycle }, payments: full ? [...s.payments, full] : s.payments });
  return full;
}

export function addExpense(e: Omit<Expense, "id">) {
  update((s) => ({ ...s, expenses: [...s.expenses, { ...e, id: uid("exp") }] }));
}
export function removeExpense(id: string) {
  update((s) => ({ ...s, expenses: s.expenses.filter((e) => e.id !== id) }));
}

export function addOffer(o: Omit<Offer, "id">) {
  update((s) => ({ ...s, offers: [...s.offers, { ...o, id: uid("off") }] }));
}
export function toggleOffer(id: string) {
  update((s) => ({ ...s, offers: s.offers.map((o) => (o.id === id ? { ...o, active: !o.active } : o)) }));
}

// Register: present adds a visit if the member has none that day; absent hides any visit.
export function markAttendance(memberId: string, dayTs: number, present: boolean, now: number) {
  const key = `${memberId}|${dayKey(dayTs)}`;
  update((s) => {
    const marks = { ...s.attendanceMarks };
    if (!present) {
      marks[key] = "A";
      return { ...s, attendanceMarks: marks, sessions: s.sessions.filter((x) => !(x.memberId === memberId && dayKey(x.checkIn) === dayKey(dayTs))) };
    }
    delete marks[key];
    const today = dayKey(now) === dayKey(dayTs);
    const at = today ? now : dayTs + 18 * 3600000;
    const session: Session = { id: uid("reg"), memberId, checkIn: at, checkOut: today ? null : at + 3600000, source: "app" };
    return { ...s, attendanceMarks: marks, sessions: [...s.sessions, session] };
  });
}

export function logReminders(entries: { memberId: string; kind: ReminderLog["kind"]; auto: boolean }[]) {
  if (!entries.length) return;
  const at = Date.now();
  update((s) => ({ ...s, reminderLog: [...s.reminderLog, ...entries.map((e) => ({ id: uid("rem"), at, ...e }))].slice(-300) }));
}
export function setAutoAlerts(on: boolean) {
  update((s) => ({ ...s, autoAlerts: on }));
}
export type { Method };

export type ImportItem = { member: Member; profile: Partial<Profile>; cycle: Cycle; payment: Omit<Payment, "id" | "receiptNo"> | null };

// Adds a whole sheet of members in one save. hideDemo turns off the made-up demo members.
export function importMembers(items: ImportItem[], hideDemo: boolean) {
  const s = read();
  let n = s.payments.length;
  const payments = [...s.payments];
  const profiles = { ...s.profiles };
  const cycles = { ...s.cycles };
  for (const it of items) {
    profiles[it.member.id] = it.profile;
    cycles[it.member.id] = it.cycle;
    if (it.payment) payments.push({ ...it.payment, id: uid("pay"), receiptNo: `RC-${100001 + n++}` });
  }
  commit({ ...s, admitted: [...s.admitted, ...items.map((i) => i.member)], profiles, cycles, payments, hideDemo: hideDemo || s.hideDemo });
}

// Gives a member admitted in the app a trainer (new members start with none).
export function assignTrainer(memberId: string, trainerId: string) {
  update((s) => ({ ...s, admitted: s.admitted.map((m) => (m.id === memberId ? { ...m, trainerId } : m)) }));
}
