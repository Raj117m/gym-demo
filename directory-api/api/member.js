// KILO member lookup: one number in, that one member out. The member list lives in a Neon Postgres database (Singapore).
import { neon } from "@neondatabase/serverless";

const sql = neon(process.env.DATABASE_URL ?? process.env.POSTGRES_URL);
const ALLOWED = ["https://raj117m.github.io", "http://localhost:3000", "http://localhost:3300"];

export default async function handler(req, res) {
  const origin = req.headers.origin;
  if (ALLOWED.includes(origin)) res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Vary", "Origin");
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "OPTIONS") return res.status(204).end();

  const phone = String(req.query.phone ?? "").replace(/\D/g, "").slice(-10);
  if (!/^[6-9]\d{9}$/.test(phone)) return res.status(200).json({ found: false });

  try {
    // Slow down number guessing: 12 lookups a minute per caller.
    await sql`create table if not exists lookups (ip text, minute bigint, n int, primary key (ip, minute))`;
    const ip = String(req.headers["x-forwarded-for"] ?? "unknown").split(",")[0].trim();
    const minute = Math.floor(Date.now() / 60000);
    const [{ n }] = await sql`insert into lookups (ip, minute, n) values (${ip}, ${minute}, 1)
      on conflict (ip, minute) do update set n = lookups.n + 1 returning n`;
    if (n > 12) return res.status(429).json({ found: false, error: "Too many tries. Wait a minute." });

    const rows = await sql`select name, phone, joining, expiry, duration, amount, balance from members where phone = ${phone}`;
    return res.status(200).json(rows.length ? { found: true, ...rows[0] } : { found: false });
  } catch {
    return res.status(500).json({ found: false, error: "Lookup failed" });
  }
}
