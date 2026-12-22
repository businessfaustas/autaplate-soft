import { PDFDocument, rgb, type PDFFont, type PDFPage, type RGB } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { mont_regular, mont_semibold, mont_extrabold } from "./fonts-data";
import { logo_png } from "./logo-data";
import type { Client, Order, OrderItem, Settings } from "../types";
import { carLabel } from "../format";

export type Lang = "lt" | "en";
export type InvoiceData = { order: Order; items: OrderItem[]; client: Client; settings: Settings; lang?: Lang };

const b64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

const RED = rgb(0.878, 0, 0), SALMON = rgb(1, 0.42, 0.42), MAROON = rgb(0.48, 0, 0);
const BLACK = rgb(0.04, 0.04, 0.04), WHITE = rgb(1, 1, 1), INK = rgb(0.1, 0.1, 0.1), MUTED = rgb(0.45, 0.45, 0.45), BOX = rgb(0.945, 0.945, 0.945);

// Dizainas braižomas „ekrano pikseliais“ (745 × 1052, y žemyn), kaip pavyzdyje; K konvertuoja į PDF taškus (A4).
const PW = 745, PH = 1052, W = 595.28, H = 841.89, K = W / PW;

const T = {
  lt: { invoice: "SĄSKAITA FAKTŪRA", no: "Nr.", invoiceNo: "SĄSKAITOS NR.", issued: "IŠRAŠYTA", due: "APMOKĖTI", onReceipt: "Gavus sąskaitą", amountDue: "SUMA MOKĖTI", from: "PARDAVĖJAS", billTo: "PIRKĖJAS", desc: "APRAŠYMAS", qty: "KIEK.", rate: "KAINA", amount: "SUMA", subtotal: "Tarpinė suma", net: "Suma be PVM", vat: "PVM", paid: "Sumokėta", totalDue: "VISO MOKĖTI", payment: "MOKĖJIMO REKVIZITAI", method: "Būdas", transfer: "Banko pavedimas", beneficiary: "Gavėjas", reference: "Paskirtis", notes: "PASTABOS", shipping: "Pristatymas", locker: "paštomatas", paidStamp: "APMOKĖTA", locale: "lt-LT" },
  en: { invoice: "INVOICE", no: "No.", invoiceNo: "INVOICE NO.", issued: "ISSUED", due: "DUE", onReceipt: "On receipt", amountDue: "AMOUNT DUE", from: "FROM", billTo: "BILL TO", desc: "DESCRIPTION", qty: "QTY", rate: "RATE", amount: "AMOUNT", subtotal: "Subtotal", net: "Net amount", vat: "VAT", paid: "Paid", totalDue: "TOTAL DUE", payment: "PAYMENT DETAILS", method: "Method", transfer: "Bank transfer", beneficiary: "Beneficiary", reference: "Reference", notes: "NOTES", shipping: "Shipping", locker: "parcel locker", paidStamp: "PAID", locale: "en-GB" },
} as const;

function money(n: number, lang: Lang): string {
  const [i, d] = Math.abs(n).toFixed(2).split(".");
  const g = i.replace(/\B(?=(\d{3})+(?!\d))/g, lang === "lt" ? " " : ",");
  return `${n < 0 ? "-" : ""}${g}${lang === "lt" ? "," : "."}${d} €`;
}
function dateFmt(iso: string, lang: Lang): string {
  if (lang === "lt") return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Vilnius" }).format(new Date(iso));
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Vilnius", day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));
}

export async function generateInvoicePdf(d: InvoiceData): Promise<Uint8Array> {
  const { order, items, client, settings: s } = d;
  const lang: Lang = d.lang === "en" ? "en" : "lt";
  const L = T[lang];
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle(`${L.invoice} ${order.order_number}`); pdf.setAuthor(s.company_name); pdf.setCreator("AUTAPLATE"); pdf.setProducer("AUTAPLATE");
  const reg = await pdf.embedFont(b64(mont_regular), { subset: true });
  const semi = await pdf.embedFont(b64(mont_semibold), { subset: true });
  const xbold = await pdf.embedFont(b64(mont_extrabold), { subset: true });
  const logo = await pdf.embedPng(b64(logo_png));

  let page: PDFPage = pdf.addPage([W, H]);

  // ── primityvai (koordinatės – „pikseliai“) ──
  const rect = (x: number, y: number, w: number, h: number, color: RGB) => page.drawRectangle({ x: x * K, y: H - (y + h) * K, width: w * K, height: h * K, color });
  const poly = (pts: [number, number][], color: RGB) => page.drawSvgPath(`M ${pts.map(([x, y]) => `${x} ${y}`).join(" L ")} Z`, { x: 0, y: H, scale: K, color, borderWidth: 0 });
  const tw = (t: string, font: PDFFont, size: number, sp: number) => [...t].reduce((a, ch) => a + font.widthOfTextAtSize(ch, size) + sp, 0) - sp;
  const text = (t: string, x: number, y: number, o: { size?: number; font?: PDFFont; color?: RGB; sp?: number; align?: "left" | "right" } = {}) => {
    const size = o.size ?? 9, font = o.font ?? reg, sp = o.sp ?? 0;
    let cx = x * K; if (o.align === "right") cx -= (sp ? tw(t, font, size, sp) : font.widthOfTextAtSize(t, size));
    const yy = H - y * K;
    if (!sp) { page.drawText(t, { x: cx, y: yy, size, font, color: o.color ?? INK }); return; }
    for (const ch of t) { page.drawText(ch, { x: cx, y: yy, size, font, color: o.color ?? INK }); cx += font.widthOfTextAtSize(ch, size) + sp; }
  };
  const wrap = (t: string, font: PDFFont, size: number, maxPx: number): string[] => {
    const out: string[] = [];
    for (const para of t.split(/\r?\n/)) {
      let line = "";
      for (const word of para.split(/\s+/)) {
        const cand = line ? `${line} ${word}` : word;
        if (font.widthOfTextAtSize(cand, size) / K <= maxPx) { line = cand; continue; }
        if (line) out.push(line);
        let w = word;
        while (font.widthOfTextAtSize(w, size) / K > maxPx && w.length > 1) { let i = w.length - 1; while (i > 1 && font.widthOfTextAtSize(w.slice(0, i), size) / K > maxPx) i--; out.push(w.slice(0, i)); w = w.slice(i); }
        line = w;
      }
      out.push(line);
    }
    return out;
  };

  // ── dekoracijos ──
  const topStripes = () => { poly([[548, 0], [596, 0], [572, 28], [524, 28]], RED); poly([[604, 0], [630, 0], [606, 28], [580, 28]], SALMON); poly([[638, 0], [PW, 0], [PW, 28], [614, 28]], MAROON); };
  const footerBar = (extra?: string) => {
    rect(0, 978, PW, 74, BLACK);
    poly([[628, 978], [668, 978], [618, 1052], [578, 1052]], RED); poly([[676, 978], [690, 978], [640, 1052], [626, 1052]], SALMON); poly([[698, 978], [PW, 978], [PW, 1052], [648, 1052]], MAROON);
    let x = 40;
    [s.address, s.phone, s.website].filter(Boolean).forEach((t) => {
      poly([[x, 1021], [x + 9, 1021], [x + 6, 1029], [x - 3, 1029]], RED);
      text(t, x + 16, 1029, { size: 7.5, font: semi, color: WHITE }); x += 16 + semi.widthOfTextAtSize(t, 7.5) / K + 24;
    });
    if (extra) text(extra, 560, 1029, { size: 7, color: rgb(0.7, 0.7, 0.7), align: "right" });
  };

  // ── antraštė ──
  rect(0, 0, PW, 198, BLACK);
  topStripes();
  poly([[440, 197], [PW, 160], [PW, 183], [440, 214]], RED);
  poly([[440, 214], [PW, 183], [PW, 190], [440, 221]], MAROON);
  rect(0, 221, 440, 0, WHITE);
  const lw = 224, lh = (lw * logo.height) / logo.width;
  page.drawImage(logo, { x: 46 * K, y: H - (90 + lh / 2) * K, width: lw * K, height: lh * K });
  let tsize = 30; while (tw(L.invoice, xbold, tsize, 3) > 330 && tsize > 14) tsize -= 1;
  text(L.invoice, 700, 80 + tsize * 0.55, { size: tsize, font: xbold, color: WHITE, sp: 3, align: "right" });
  text(`${L.no} ${order.order_number}`, 700, 118, { size: 8, font: semi, color: RED, sp: 2, align: "right" });

  // ── 4 info blokai ──
  const total = Number(order.total), paid = Number(order.amount_paid), due = Math.max(0, total - paid);
  const info: [string, string, boolean][] = [[L.invoiceNo, order.order_number, false], [L.issued, dateFmt(order.created_at, lang), false], [L.due, order.payment_status === "paid" ? L.paidStamp : L.onReceipt, false], [L.amountDue, money(due, lang), true]];
  [41, 209, 379, 547].forEach((x, i) => {
    rect(x, 246, 3, 28, RED);
    text(info[i][0], x + 12, 254, { size: 5.8, color: MUTED, sp: 1.6 });
    text(info[i][1], x + 12, 270, { size: 9.5, font: semi, color: info[i][2] ? RED : INK });
  });

  // ── Pardavėjas / Pirkėjas ──
  const party = (x: number, title: string, lines: string[]) => {
    text(title, x, 309, { size: 6, font: semi, color: MUTED, sp: 2.2 });
    rect(x, 318, 314, 0.8, rgb(0.88, 0.88, 0.88));
    let y = 338;
    lines.filter(Boolean).forEach((ln, i) => wrap(ln, i === 0 ? semi : reg, i === 0 ? 9.5 : 8, 300).forEach((w) => { text(w, x, y, { size: i === 0 ? 9.5 : 8, font: i === 0 ? semi : reg, color: INK }); y += 15; }));
    return y;
  };
  const y1 = party(41, L.from, [s.company_name, s.contact_name, s.address, s.phone, s.website, s.company_code && (lang === "lt" ? `Įm. k. ${s.company_code}` : `Reg. ${s.company_code}`), s.vat_code && `${lang === "lt" ? "PVM kodas" : "VAT"} ${s.vat_code}`] as string[]);
  const y2 = party(389, L.billTo, [client.name, ...(client.address ?? "").split(/\r?\n/), client.phone ?? "", client.email ?? ""]);

  // ── lentelė ──
  const cols = { n: 50, d: 83, q: 508, r: 598, a: 693 };
  let y = Math.max(y1, y2) + 14;
  const tableHead = () => {
    rect(41, y, PW - 82, 28, BLACK);
    const h = { size: 5.8, font: semi, color: WHITE, sp: 1.8 };
    text("#", cols.n, y + 18, h); text(L.desc, cols.d, y + 18, h);
    text(L.qty, cols.q, y + 18, { ...h, align: "right" }); text(L.rate, cols.r, y + 18, { ...h, align: "right" }); text(L.amount, cols.a, y + 18, { ...h, align: "right" });
    y += 28;
  };
  const newPage = (head = true) => { footerBar(); page = pdf.addPage([W, H]); rect(0, 0, PW, 70, BLACK); topStripes(); text(`${L.invoice} · ${order.order_number}`, 41, 42, { size: 10, font: xbold, color: WHITE, sp: 1.5 }); y = 100; if (head) tableHead(); };
  tableHead();

  type Row = { title: string; sub?: string; qty: number; price: number };
  const rows: Row[] = items.map((i, idx) => ({ title: i.description, sub: idx === 0 ? [carLabel(order), order.car_vin ? `VIN ${order.car_vin}` : ""].filter(Boolean).join(" · ") : undefined, qty: Number(i.qty), price: Number(i.unit_price) }));
  if (Number(order.shipping_price) > 0) {
    const carrier = order.delivery_type === "omniva" ? "Omniva" : order.delivery_type === "dpd" ? "DPD" : "";
    rows.push({ title: L.shipping, sub: [carrier && `${carrier} ${L.locker}`, order.delivery_address].filter(Boolean).join(" · "), qty: 1, price: Number(order.shipping_price) });
  }
  rows.forEach((r, idx) => {
    const tl = wrap(r.title, semi, 9, cols.q - 50 - cols.d);
    const h = 14 + tl.length * 14 + (r.sub ? 13 : 0) + 12;
    if (y + h > 935 && idx > 0) newPage();
    text(String(idx + 1).padStart(2, "0"), cols.n, y + 24, { size: 8.5, font: xbold, color: RED });
    tl.forEach((ln, i) => text(ln, cols.d, y + 24 + i * 14, { size: 9, font: semi }));
    if (r.sub) text(r.sub, cols.d, y + 24 + tl.length * 14, { size: 6.8, color: MUTED });
    const q = Number.isInteger(r.qty) ? String(r.qty) : r.qty.toFixed(2).replace(".", lang === "lt" ? "," : ".");
    text(q, cols.q, y + 24, { size: 8.5, font: semi, align: "right" }); text(money(r.price, lang), cols.r, y + 24, { size: 8.5, font: semi, align: "right" }); text(money(r.qty * r.price, lang), cols.a, y + 24, { size: 8.5, font: semi, align: "right" });
    y += h; rect(41, y - 0.5, PW - 82, 0.9, BLACK);
  });

  // ── sumos ──
  const boxesH = 128;
  const rate = Number(s.vat_rate);
  const subRows = (rate > 0 ? 2 : 1) + (paid > 0 ? 1 : 0);
  if (y + 26 + subRows * 28 + 6 + 38 + 26 + boxesH > 962) newPage(false);
  y += 26;
  const sub = (label: string, val: string) => { rect(450, y, 253, 28, BOX); text(label, 461, y + 18, { size: 8, font: semi }); text(val, 693, y + 18, { size: 8, font: semi, align: "right" }); y += 28; };
  if (rate > 0) { const net = total / (1 + rate / 100); sub(L.net, money(net, lang)); sub(`${L.vat} ${rate}%`, money(total - net, lang)); } else sub(L.subtotal, money(total, lang));
  if (paid > 0) sub(L.paid, money(paid, lang));
  y += 6; rect(450, y, 253, 38, RED);
  text(L.totalDue, 461, y + 24, { size: 9.5, font: xbold, color: WHITE, sp: 0.4 }); text(money(due, lang), 693, y + 24, { size: 9.5, font: xbold, color: WHITE, align: "right" });
  y += 38 + 26;

  // ── rekvizitai + pastabos ──
  const by = Math.max(y, 667), bh = boxesH;
  const iban = s.iban.replace(/\s+/g, "").replace(/(.{4})/g, "$1 ").trim();
  rect(41, by, 314, bh, BOX); rect(41, by, 314, 2.5, BLACK);
  text(L.payment, 56, by + 24, { size: 5.8, font: semi, sp: 2 });
  const kv: [string, string][] = [[L.method, L.transfer], [L.beneficiary, (s.beneficiary || s.company_name).toUpperCase()], ["IBAN", iban], ["BIC / SWIFT", s.swift && (s.bank_name ? `${s.swift} (${s.bank_name})` : s.swift)], [L.reference, order.order_number]].filter(([, v]) => v) as [string, string][];
  kv.forEach(([k, v], i) => { text(k, 56, by + 46 + i * 18, { size: 7.3, color: MUTED }); text(v, 136, by + 46 + i * 18, { size: 7.8, font: semi }); });
  if (!s.iban) text("IBAN?", 136, by + 82, { size: 7.8, font: semi, color: RED });
  rect(385, by, 318, bh, BOX); rect(385, by, 318, 2.5, BLACK);
  text(L.notes, 400, by + 24, { size: 5.8, font: semi, sp: 2 });
  let ny = by + 46;
  wrap(lang === "lt" ? s.invoice_note : s.invoice_note_en, reg, 8, 285).forEach((ln) => { if (ny < by + bh - 8) { text(ln, 400, ny, { size: 8 }); ny += 14; } });
  footerBar();

  const pages = pdf.getPages().length; if (pages > 1) pdf.getPages().forEach((p, i) => { page = p; text(`${i + 1} / ${pages}`, 560, 1029, { size: 7, color: rgb(0.7, 0.7, 0.7), align: "right" }); });
  return pdf.save();
}
