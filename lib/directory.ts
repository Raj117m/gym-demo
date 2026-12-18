// The member directory is a private Google Sheet behind a small Apps Script (see apps-script/Code.gs).
// The app asks it about one number at a time; it never receives the whole list.
export const DIRECTORY_URL =
  process.env.NEXT_PUBLIC_DIRECTORY_URL ??
  "https://script.google.com/macros/s/AKfycbyNIkRb0DlAStve3hV490RZOTSY4jKHDJ0EZ7-Qm_DbD2BvB-JzVJ_V4C0Psm6OjYYV/exec";

export type DirectoryRow = { name: string; phone: string; joining: string; expiry: string; duration: string; amount: string; balance: string };

export async function lookupNumber(phone: string): Promise<DirectoryRow | null | "error"> {
  try {
    const res = await fetch(`${DIRECTORY_URL}?phone=${phone}`);
    const j = await res.json();
    return j && j.found ? (j as DirectoryRow) : null;
  } catch {
    return "error";
  }
}

export const rowToLine = (r: DirectoryRow) => [r.name, r.phone, r.joining, r.expiry, r.duration, r.amount, r.balance].join("\t");
