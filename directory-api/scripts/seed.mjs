// Loads the member sheet (CSV: Name,Mobile,Joining,Expiry,Duration,Amount,Balance,Mark) into the database.
// Run:  vercel env run -- node scripts/seed.mjs path/to/members.csv
import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";

const sql = neon(process.env.DATABASE_URL ?? process.env.POSTGRES_URL);
await sql`create table if not exists members (phone text primary key, name text, joining text, expiry text, duration text, amount text, balance text, mark text)`;
const lines = readFileSync(process.argv[2], "utf8").split(/\r?\n/).filter(Boolean).slice(1);
let ok = 0;
const skipped = [];
for (const l of lines) {
  const [name, mobile, joining, expiry, duration, amount, balance, mark] = l.split(",").map((s) => s.trim());
  const phone = (mobile ?? "").replace(/\D/g, "").slice(-10);
  if (!/^[6-9]\d{9}$/.test(phone)) { skipped.push(`${name} (no valid number)`); continue; }
  await sql`insert into members (phone, name, joining, expiry, duration, amount, balance, mark)
    values (${phone}, ${name}, ${joining}, ${expiry}, ${duration}, ${amount}, ${balance}, ${mark})
    on conflict (phone) do update set name = excluded.name, joining = excluded.joining, expiry = excluded.expiry,
      duration = excluded.duration, amount = excluded.amount, balance = excluded.balance, mark = excluded.mark`;
  ok++;
}
console.log(`loaded ${ok}; skipped: ${skipped.join(", ") || "none"}`);
