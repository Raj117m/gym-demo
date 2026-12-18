// The member directory is a Neon database on Vercel (see directory-api/).
// The app asks it about one number at a time; it never receives the whole list.
export const DIRECTORY_URL =
  process.env.NEXT_PUBLIC_DIRECTORY_URL ??
  "https://kilo-directory.vercel.app/api/member";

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
