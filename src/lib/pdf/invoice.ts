import { PDFDocument, rgb, type PDFFont, type PDFPage, type RGB } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { inter_regular, inter_bold } from "./fonts-data";
import { logo_png } from "./logo-data";
import type { Client, Order, OrderItem, Settings } from "../types";
import { carLabel, dateLt, eur } from "../format";

export type InvoiceData = { order: Order; items: OrderItem[]; client: Client; settings: Settings };

const b64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const RED = rgb(0.878, 0, 0);
const BLACK = rgb(0, 0, 0);
const WHITE = rgb(1, 1, 1);
const INK = rgb(0.1, 0.1, 0.1);
const MUTED = rgb(0.4, 0.4, 0.4);
const LINE = rgb(0.86, 0.86, 0.86);
const PANEL = rgb(0.96, 0.96, 0.96);

const W = 595.28, H = 841.89, M = 40;
const HEADER_H = 128;

function wrap(text: string, font: PDFFont, size: number, maxW: number): string[] {
  const out: string[] = [];
  for (const para of text.split(/\r?\n/)) {
    let line = "";
    for (const word of para.split(/\s+/)) {
      const t = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(t, size) <= maxW) { line = t; continue; }
      if (line) out.push(line);
      // labai ilgas žodis – laužome per simbolius
      let w = word;
      while (font.widthOfTextAtSize(w, size) > maxW) {
        let i = w.length - 1; while (i > 1 && font.widthOfTextAtSize(w.slice(0, i), size) > maxW) i--;
        out.push(w.slice(0, i)); w = w.slice(i);
      }
      line = w;
    }
    out.push(line);
  }
  return out;
}

/** Lygiagretainis (pasviręs) brūkšnys – viršus y=top, apačia y=bottom, pasvirimas dx į kairę. */
function stripe(page: PDFPage, x: number, w: number, top: number, bottom: number, dx: number, color: RGB) {
  page.drawSvgPath(`M ${x} 0 L ${x + w} 0 L ${x + w - dx} ${top - bottom} L ${x - dx} ${top - bottom} Z`, { x: 0, y: top, color, borderWidth: 0 });
}

export async function generateInvoicePdf(d: InvoiceData): Promise<Uint8Array> {
  const { order, items, client, settings: s } = d;
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle(`Sąskaita ${order.order_number}`); pdf.setAuthor(s.company_name); pdf.setCreator("AUTAPLATE"); pdf.setProducer("AUTAPLATE");
  const reg = await pdf.embedFont(b64(inter_regular), { subset: false });
  const bold = await pdf.embedFont(b64(inter_bold), { subset: false });
  const logo = await pdf.embedPng(b64(logo_png));

  let page = pdf.addPage([W, H]);

  const text = (t: string, x: number, y: number, o: { size?: number; font?: PDFFont; color?: RGB; align?: "left" | "right" } = {}) => {
    const size = o.size ?? 9.5, font = o.font ?? reg;
    const xx = o.align === "right" ? x - font.widthOfTextAtSize(t, size) : x;
    page.drawText(t, { x: xx, y, size, font, color: o.color ?? INK });
  };

  // ───── Juodas antraštės blokas + raudoni įstrižiniai brūkšniai ─────
  const drawHeader = () => {
    page.drawRectangle({ x: 0, y: H - HEADER_H, width: W, height: HEADER_H, color: BLACK });
    const top = H, bottom = H - HEADER_H;
    stripe(page, 372, 26, top, bottom, 46, RED);
    stripe(page, 410, 10, top, bottom, 46, RED);
    stripe(page, 430, 5, top, bottom, 46, RED);
    page.drawRectangle({ x: 0, y: H - HEADER_H - 4, width: W, height: 4, color: RED });
    const lw = 190, lh = (lw / logo.width) * logo.height;
    page.drawImage(logo, { x: M, y: H - HEADER_H / 2 - lh / 2, width: lw, height: lh });
  };
  drawHeader();
  // Pavadinimas dešinėje (virš pasvirusių brūkšnių, ant juodo fono)
  text("SĄSKAITA FAKTŪRA", W - M, H - 52, { size: 17, font: bold, color: WHITE, align: "right" });
  text(`Nr. ${order.order_number}`, W - M, H - 72, { size: 11, font: bold, color: WHITE, align: "right" });
  text(`Data: ${dateLt(order.created_at)}`, W - M, H - 88, { size: 9, color: rgb(0.8, 0.8, 0.8), align: "right" });

  // ───── Šalys ─────
  let y = H - HEADER_H - 38;
  const colW = (W - 2 * M - 24) / 2;
  const party = (x: number, title: string, lines: string[]) => {
    text(title.toUpperCase(), x, y, { size: 8, font: bold, color: RED });
    page.drawRectangle({ x, y: y - 5, width: 22, height: 1.5, color: RED });
    let yy = y - 20;
    lines.filter(Boolean).forEach((l, i) => { for (const w of wrap(l, i === 0 ? bold : reg, i === 0 ? 11 : 9.5, colW)) { text(w, x, yy, { size: i === 0 ? 11 : 9.5, font: i === 0 ? bold : reg, color: i === 0 ? INK : MUTED }); yy -= 14; } });
    return yy;
  };
  const sellerLines = [s.company_name, s.address, s.company_code && `Įm. kodas: ${s.company_code}`, s.vat_code && `PVM kodas: ${s.vat_code}`, s.phone && `Tel.: ${s.phone}`, s.email];
  const buyerLines = [client.name, client.email ?? "", client.phone ? `Tel.: ${client.phone}` : "", carLabel(order) && `Automobilis: ${carLabel(order)}`, order.car_vin ? `VIN: ${order.car_vin}` : ""];
  const y1 = party(M, "Pardavėjas", sellerLines as string[]);
  const y2 = party(M + colW + 24, "Pirkėjas", buyerLines as string[]);
  y = Math.min(y1, y2) - 14;

  // ───── Lentelė ─────
  const cx = { nr: M + 8, desc: M + 36, qty: W - M - 170, price: W - M - 96, sum: W - M - 8 };
  const header = () => {
    page.drawRectangle({ x: M, y: y - 8, width: W - 2 * M, height: 24, color: BLACK });
    page.drawRectangle({ x: M, y: y - 8, width: 4, height: 24, color: RED });
    const t = { size: 8.5, font: bold, color: WHITE };
    text("NR.", cx.nr, y, t); text("APRAŠYMAS", cx.desc, y, t);
    text("KIEKIS", cx.qty, y, { ...t, align: "right" }); text("KAINA", cx.price, y, { ...t, align: "right" }); text("SUMA", cx.sum, y, { ...t, align: "right" });
    y -= 26;
  };
  header();

  const newPage = () => { page = pdf.addPage([W, H]); page.drawRectangle({ x: 0, y: H - 16, width: W, height: 16, color: BLACK }); page.drawRectangle({ x: 0, y: H - 18, width: W, height: 2, color: RED }); y = H - 50; header(); };

  const rowsData = [...items.map((i) => ({ desc: i.description, qty: Number(i.qty), price: Number(i.unit_price) }))];
  if (Number(order.shipping_price) > 0) rowsData.push({ desc: `Pristatymas (${order.delivery_type === "omniva" ? "Omniva" : order.delivery_type === "dpd" ? "DPD" : ""} paštomatas)`, qty: 1, price: Number(order.shipping_price) });
  rowsData.forEach((r, idx) => {
    const lines = wrap(r.desc, reg, 9.5, cx.qty - 52 - cx.desc);
    const h = Math.max(24, lines.length * 13 + 12);
    if (y - h < 250) newPage();
    if (idx % 2 === 0) page.drawRectangle({ x: M, y: y - h + 16, width: W - 2 * M, height: h, color: PANEL });
    text(String(idx + 1), cx.nr, y, { color: MUTED });
    lines.forEach((l, i) => text(l, cx.desc, y - i * 13));
    const q = Number.isInteger(r.qty) ? String(r.qty) : r.qty.toFixed(2).replace(".", ",");
    text(q, cx.qty, y, { align: "right" }); text(eur(r.price), cx.price, y, { align: "right" }); text(eur(r.qty * r.price), cx.sum, y, { font: bold, align: "right" });
    y -= h;
  });
  page.drawRectangle({ x: M, y: y + 14, width: W - 2 * M, height: 1, color: LINE });

  // ───── Sumos ─────
  const total = Number(order.total), paid = Number(order.amount_paid), due = Math.max(0, total - paid);
  y -= 12;
  const rate = Number(s.vat_rate);
  const sumRow = (label: string, val: string, o: { b?: boolean; color?: RGB } = {}) => {
    text(label, W - M - 150, y, { font: o.b ? bold : reg, color: o.color ?? MUTED, size: o.b ? 11 : 9.5 });
    text(val, W - M - 8, y, { font: o.b ? bold : reg, align: "right", color: o.color ?? INK, size: o.b ? 11 : 9.5 });
    y -= o.b ? 20 : 16;
  };
  if (rate > 0) { const net = total / (1 + rate / 100); sumRow("Suma be PVM", eur(net)); sumRow(`PVM ${rate}%`, eur(total - net)); }
  page.drawRectangle({ x: W - M - 160, y: y - 8, width: 160, height: 26, color: RED });
  text("IŠ VISO", W - M - 150, y, { font: bold, color: WHITE, size: 10 });
  text(eur(total), W - M - 8, y, { font: bold, color: WHITE, size: 12, align: "right" });
  y -= 32;
  if (paid > 0) sumRow("Sumokėta", eur(paid));
  if (paid > 0 && due > 0.004) sumRow("Liko apmokėti", eur(due), { b: true, color: RED });

  // ───── Mokėjimo rekvizitų blokas ─────
  const boxH = 112, boxY = Math.min(y - 10, 230) - boxH + 40;
  const by = Math.max(boxY, 96);
  page.drawRectangle({ x: M, y: by, width: W - 2 * M, height: boxH, color: PANEL });
  page.drawRectangle({ x: M, y: by, width: 5, height: boxH, color: RED });
  text("MOKĖJIMO REKVIZITAI", M + 20, by + boxH - 22, { size: 9, font: bold, color: RED });
  const kv: [string, string][] = [
    ["Gavėjas", s.company_name], ["Bankas", s.bank_name], ["IBAN", s.iban.replace(/(.{4})/g, "$1 ").trim()], ["SWIFT / BIC", s.swift],
    ["Mokėjimo paskirtis", `Sąskaita ${order.order_number}`],
  ].filter(([, v]) => v) as [string, string][];
  kv.forEach(([k, v], i) => {
    const yy = by + boxH - 42 - i * 15;
    text(k, M + 20, yy, { size: 9, color: MUTED });
    text(v, M + 130, yy, { size: k === "IBAN" ? 11 : 9.5, font: k === "IBAN" ? bold : reg });
  });
  if (!s.iban) text("Nenurodytas IBAN – užpildykite Nustatymuose.", M + 20, by + boxH - 42, { color: RED });
  // Būsenos ženklas dešinėje
  const paidFull = order.payment_status === "paid";
  const stamp = paidFull ? "APMOKĖTA" : "APMOKĖTI";
  const sw = bold.widthOfTextAtSize(stamp, 13) + 24;
  page.drawRectangle({ x: W - M - sw - 16, y: by + boxH - 40, width: sw, height: 26, borderColor: paidFull ? rgb(0.1, 0.55, 0.25) : RED, borderWidth: 1.5 });
  text(stamp, W - M - sw - 4, by + boxH - 32, { size: 13, font: bold, color: paidFull ? rgb(0.1, 0.55, 0.25) : RED });
  if (!paidFull) text(`Suma: ${eur(due > 0 ? due : total)}`, W - M - 16, by + boxH - 62, { size: 11, font: bold, align: "right" });

  // ───── Pabaiga ─────
  if (s.invoice_note) text(s.invoice_note, M, by - 24, { size: 9.5, color: MUTED });
  text("Sąskaita sudaryta elektroniniu būdu ir galioja be parašo.", M, by - 40, { size: 8, color: MUTED });
  pdf.getPages().forEach((p, i, all) => {
    p.drawRectangle({ x: 0, y: 0, width: W, height: 30, color: BLACK });
    p.drawRectangle({ x: 0, y: 30, width: W, height: 2.5, color: RED });
    stripe(p, W - 110, 16, 30, 0, 14, RED); stripe(p, W - 80, 6, 30, 0, 14, RED);
    p.drawText(`${s.company_name} · ${s.address} · ${s.email}${s.website ? " · " + s.website : ""}`, { x: M, y: 11, size: 8, font: reg, color: rgb(0.8, 0.8, 0.8) });
    if (all.length > 1) p.drawText(`${i + 1} / ${all.length}`, { x: W - M - 70, y: 11, size: 8, font: reg, color: rgb(0.8, 0.8, 0.8) });
  });
  return pdf.save();
}
