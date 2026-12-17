import { BRAND } from "./brand";
import { fmtDayLong, fmtDayShort, fmtINR, fmtTime } from "./dates";
import type { PaymentRow, Profile, Cycle } from "./gym";

// Draws the receipt on a canvas in the Moko cream, ink and terracotta palette, so it can be downloaded or shared as a picture.
export function receiptBlob(p: PaymentRow, profile: Profile | undefined, cycle: Cycle | undefined): Promise<Blob> {
  const W = 720, H = 980, S = 2;
  const c = document.createElement("canvas");
  c.width = W * S; c.height = H * S;
  const g = c.getContext("2d")!;
  g.scale(S, S);
  const INK = "#1f1916", CREAM = "#faf6ee", CARD = "#f0e8d8", MUTED = "#6e635b", CTA = "#c84b31", GOLD = "#e5a93b", GREEN = "#16795c";
  const font = (w: number, s: number) => `${w} ${s}px "Plus Jakarta Sans Variable", "Plus Jakarta Sans", system-ui, sans-serif`;
  const text = (t: string, x: number, y: number, f: string, color = INK, align: CanvasTextAlign = "left") => {
    g.font = f; g.fillStyle = color; g.textAlign = align; g.fillText(t, x, y);
  };
  const dash = (y: number) => {
    g.save(); g.setLineDash([6, 6]); g.strokeStyle = "#b9ab92"; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(48, y); g.lineTo(W - 48, y); g.stroke(); g.restore();
  };
  const card = (x: number, y: number, w: number, h: number, r1: number, r2: number, fill: string) => {
    g.beginPath();
    g.moveTo(x + r1, y); g.lineTo(x + w - r2, y); g.quadraticCurveTo(x + w, y, x + w, y + r2);
    g.lineTo(x + w, y + h - r1); g.quadraticCurveTo(x + w, y + h, x + w - r1, y + h);
    g.lineTo(x + r2, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r2);
    g.lineTo(x, y + r1); g.quadraticCurveTo(x, y, x + r1, y); g.closePath();
    g.fillStyle = INK; g.save(); g.translate(5, 5); g.fill(); g.restore();
    g.fillStyle = fill; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
  };

  g.fillStyle = CREAM; g.fillRect(0, 0, W, H);
  card(28, 28, W - 62, H - 62, 36, 8, CARD);

  // logo plate
  g.beginPath(); g.arc(84, 96, 24, 0, Math.PI * 2); g.fillStyle = GOLD; g.fill(); g.lineWidth = 2.4; g.strokeStyle = INK; g.stroke();
  g.beginPath(); g.arc(84, 96, 15, 0, Math.PI * 2); g.lineWidth = 1.8; g.stroke();
  g.beginPath(); g.arc(84, 96, 4.5, 0, Math.PI * 2); g.fillStyle = INK; g.fill();
  text(BRAND.name, 122, 106, font(800, 36));
  text("PAYMENT RECEIPT", W - 52, 88, font(700, 13), MUTED, "right");
  text(p.receiptNo, W - 52, 116, font(700, 24), INK, "right");
  dash(150);

  text("RECEIVED FROM", 52, 192, font(700, 12), MUTED);
  text(p.name, 52, 228, font(800, 32));
  text(`${p.memberNo}${profile ? "  ·  +91 " + profile.phone.slice(0, 5) + " " + profile.phone.slice(5) : ""}`, 52, 256, font(500, 16), MUTED);

  // amount block
  card(52, 290, W - 134, 150, 28, 6, "#fffcf5");
  text("AMOUNT PAID", 78, 330, font(700, 12), MUTED);
  g.font = font(800, 64);
  const grad = g.createLinearGradient(78, 0, 360, 0);
  grad.addColorStop(0, "#e5a93b"); grad.addColorStop(0.7, CTA); grad.addColorStop(1, "#9b2f1c");
  text(fmtINR(p.amount), 78, 405, font(800, 64), CTA);
  g.fillStyle = grad; g.font = font(800, 64); g.textAlign = "left"; g.fillText(fmtINR(p.amount), 78, 405);

  // stamp
  g.save(); g.translate(W - 170, 372); g.rotate(-0.2);
  const stamp = p.settled ? "PAID" : "PARTIAL";
  const stampCol = p.settled ? GREEN : CTA;
  g.strokeStyle = stampCol; g.lineWidth = 4; g.strokeRect(-70, -26, 140, 52);
  text(stamp, 0, 11, font(800, 30), stampCol, "center");
  g.restore();

  const rows: [string, string][] = [
    ["Date", `${fmtDayLong(p.date)}, ${fmtTime(p.date)}`],
    ["Method", p.method],
    ["Package", `${p.tier}${cycle ? `, ${fmtDayShort(cycle.start)} to ${fmtDayShort(cycle.expiry)}` : ""}`],
    ["Package price", fmtINR(p.price)],
    ["Balance after this payment", fmtINR(p.balanceAfter)],
  ];
  let y = 500;
  rows.forEach(([k, v], i) => {
    text(k, 52, y, font(600, 16), MUTED);
    text(v, W - 52, y, font(700, 17), i === 4 && p.balanceAfter > 0 ? CTA : INK, "right");
    y += 12; dash(y); y += 34;
  });
  if (p.note) { text(`Note: ${p.note}`, 52, y, font(500, 15), MUTED); y += 34; }

  text("Thank you for training with us.", W / 2, H - 150, font(700, 18), INK, "center");
  text("This is a computer generated receipt. No signature needed.", W / 2, H - 120, font(500, 13), MUTED, "center");
  text(`${BRAND.name}  ·  ${BRAND.gymLine}`, W / 2, H - 90, font(600, 13), MUTED, "center");

  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error("no image"))), "image/png"));
}
