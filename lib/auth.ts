"use client";
import { useSyncExternalStore } from "react";
import type { Member } from "./seed";
import type { Ctx } from "./selectors";
import { allMembers } from "./selectors";
import { profileOf } from "./gym";

// Member sign-in is a mobile number saved on this device. The number is matched
// against the contact number on each member's file, so the owner's records are the source of truth.
// v2 drops the sign-ins saved while testing, on every phone that opens this version.
const KEY = "kilo-session-v2";
const listeners = new Set<() => void>();

export const cleanPhone = (s: string) => s.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "").slice(0, 10);
export const validPhone = (p: string) => /^[6-9]\d{9}$/.test(p);

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function emit() {
  listeners.forEach((l) => l());
}

export function saveSession(phone: string) {
  try {
    window.localStorage.setItem(KEY, phone);
  } catch {
    // private mode: the sign-in lasts until the tab closes only
  }
  emit();
}

export function signOut() {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
  emit();
}

// undefined until the browser has been read, null when nobody is signed in.
export function useSessionPhone(): string | null | undefined {
  const raw = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      window.addEventListener("storage", cb);
      return () => {
        listeners.delete(cb);
        window.removeEventListener("storage", cb);
      };
    },
    () => readRaw() ?? "",
    () => undefined as unknown as string,
  );
  if (raw === undefined) return undefined;
  return raw || null;
}

export function memberByPhone(ctx: Ctx, phone: string): Member | undefined {
  if (!validPhone(phone)) return undefined;
  return allMembers(ctx).find((m) => profileOf(ctx, m).phone === phone);
}

