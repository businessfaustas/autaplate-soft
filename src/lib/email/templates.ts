import type { Client, Order, OrderItem, OrderStatus, Settings } from "../types";
import { eur } from "../format";
import { carLabel } from "../format";

const esc = (s: string | null | undefined) =>
  (s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export type EmailCtx = { order: Order; items: OrderItem[]; client: Client; settings: Settings; tracking?: string | null; appUrl: string; invoiceLang?: "lt" | "en" | null };
export type RenderedEmail = { subject: string; html: string };

const RED = "#E00000";

function shell(ctx: EmailCtx, preheader: string, title: string, bodyHtml: string): string {
  const { settings: s, appUrl } = ctx;
  return `<!doctype html><html lang="lt"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#f2f2f2;font-family:Arial,Helvetica,sans-serif;color:#1a1a1a;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f2f2;padding:24px 12px;"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:6px;overflow:hidden;">
  <tr><td style="background:#000000;padding:22px 28px;border-bottom:4px solid ${RED};">
    <img src="${esc(appUrl)}/logo.png" alt="AUTAPLATE" width="200" style="display:block;border:0;height:auto;max-width:200px;"></td></tr>
  <tr><td style="padding:32px 28px 8px 28px;">
    <h1 style="margin:0 0 16px 0;font-size:22px;line-height:1.3;color:#000;">${esc(title)}</h1>
    ${bodyHtml}
  </td></tr>
  <tr><td style="padding:8px 28px 28px 28px;">
    <p style="margin:0;font-size:14px;line-height:1.6;">Pagarbiai,<br><strong>${esc(s.company_name)}</strong></p>
  </td></tr>
  <tr><td style="background:#0b0b0b;padding:18px 28px;font-size:12px;line-height:1.6;color:#aaaaaa;">
    ${esc(s.company_name)} · ${esc(s.address)}<br>
    ${s.phone ? `Tel. ${esc(s.phone)} · ` : ""}<a href="mailto:${esc(s.email)}" style="color:${RED};text-decoration:none;">${esc(s.email)}</a>${s.website ? ` · ${esc(s.website)}` : ""}
  </td></tr>
</table></td></tr></table></body></html>`;
}

const p = (t: string) => `<p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;">${t}</p>`;
const box = (inner: string) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 18px 0;background:#f7f7f7;border-left:4px solid ${RED};"><tr><td style="padding:14px 16px;font-size:14px;line-height:1.7;">${inner}</td></tr></table>`;

function summary(ctx: EmailCtx): string {
  const { order, items } = ctx;
  const rows = items.map((i) => `<tr><td style="padding:6px 0;border-bottom:1px solid #e6e6e6;font-size:14px;">${esc(i.description)}</td>
    <td align="right" style="padding:6px 0 6px 12px;border-bottom:1px solid #e6e6e6;font-size:14px;white-space:nowrap;">${Number(i.qty)} × ${eur(i.unit_price)}</td></tr>`).join("");
  const ship = Number(order.shipping_price) > 0
    ? `<tr><td style="padding:6px 0;font-size:14px;">Pristatymas</td><td align="right" style="padding:6px 0;font-size:14px;">${eur(order.shipping_price)}</td></tr>` : "";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px 0;">${rows}${ship}
    <tr><td style="padding:10px 0 0 0;font-size:15px;"><strong>Iš viso</strong></td><td align="right" style="padding:10px 0 0 0;font-size:15px;"><strong>${eur(order.total)}</strong></td></tr></table>`;
}

const attachNote = (ctx: EmailCtx) => ctx.invoiceLang === "en" ? p(`<strong>Invoice ${esc(ctx.order.order_number)}</strong> is attached to this e-mail as a PDF.`) : ctx.invoiceLang ? p(`Sąskaita faktūra <strong>${esc(ctx.order.order_number)}</strong> pridedama prie šio laiško PDF formatu.`) : "";

const deliveryName = (o: Order) => (o.delivery_type === "omniva" ? "Omniva" : o.delivery_type === "dpd" ? "DPD" : "");

export function renderStatusEmail(to: OrderStatus, ctx: EmailCtx): RenderedEmail | null {
  const { order, client, settings: s } = ctx;
  const hello = p(`Sveiki, ${esc(client.name)},`);
  const car = carLabel(order);
  const ref = `<strong>${esc(order.order_number)}</strong>${car ? ` (${esc(car)})` : ""}`;

  if (to === "paid") {
    return {
      subject: `Gavome apmokėjimą – užsakymas ${order.order_number}`,
      html: shell(ctx, "Apmokėjimas gautas, pradedame gaminti.", "Apmokėjimas gautas",
        hello + p(`Dėkojame! Gavome apmokėjimą už užsakymą ${ref}.`) + p("Pradedame gaminti Jūsų užsakymą. Kai jis bus paruoštas, informuosime atskiru laišku.") + summary(ctx) + attachNote(ctx)),
    };
  }
  if (to === "ready") {
    const isPickup = order.delivery_type === "pickup";
    const body = isPickup
      ? p(`Jūsų užsakymas ${ref} paruoštas atsiėmimui.`) +
        box(`<strong>Atsiėmimo vieta:</strong> ${esc(s.pickup_address)}<br><strong>Darbo laikas:</strong> ${esc(s.pickup_hours)}`) +
        p("Prieš atvykdami, prašome mums parašyti ar paskambinti" + (s.phone ? ` (${esc(s.phone)})` : "") + ", kad užtikrintume, jog būsime vietoje.")
      : p(`Jūsų užsakymas ${ref} paruoštas. Artimiausiu metu jį išsiųsime${order.delivery_address ? ` į pasirinktą paštomatą: <strong>${esc(order.delivery_address)}</strong>` : ""} ir atsiųsime siuntos informaciją.`);
    return {
      subject: `Užsakymas ${order.order_number} paruoštas`,
      html: shell(ctx, isPickup ? "Užsakymas paruoštas atsiėmimui." : "Užsakymas paruoštas, netrukus išsiųsime.", "Užsakymas paruoštas", hello + body + summary(ctx) + attachNote(ctx)),
    };
  }
  if (to === "done" && order.delivery_type !== "pickup") {
    const tr = ctx.tracking?.trim();
    const info = `<strong>Siuntų tarnyba:</strong> ${deliveryName(order)} paštomatas<br>` +
      (order.delivery_address ? `<strong>Paštomatas:</strong> ${esc(order.delivery_address)}<br>` : "") +
      (tr ? `<strong>Siuntos sekimo numeris:</strong> ${esc(tr)}` : "");
    return {
      subject: `Užsakymas ${order.order_number} išsiųstas`,
      html: shell(ctx, "Užsakymas išsiųstas.", "Užsakymas išsiųstas",
        hello + p(`Jūsų užsakymas ${ref} išsiųstas.`) + box(info) +
        p("Kai siunta bus pristatyta į paštomatą, gausite pranešimą iš siuntų tarnybos.") + summary(ctx) + attachNote(ctx)),
    };
  }
  return null;
}

/** Atskiras laiškas „Sąskaita“ (be statuso keitimo) – PDF prisegamas siuntimo metu. */
export function renderInvoiceEmail(ctx: EmailCtx, lang: "lt" | "en"): RenderedEmail {
  const { order, client } = ctx;
  const c = { ...ctx, invoiceLang: lang };
  if (lang === "en") {
    return {
      subject: `Invoice ${order.order_number}`,
      html: shell(c, `Invoice ${order.order_number}`, "Your invoice",
        p(`Hello ${esc(client.name)},`) + p(`Please find the invoice for order <strong>${esc(order.order_number)}</strong> attached to this e-mail.`) + summary(c) +
        (order.payment_status === "paid" ? p("The order is paid in full. Thank you!") : p("Payment details are included in the attached invoice."))),
    };
  }
  return {
    subject: `Sąskaita ${order.order_number}`,
    html: shell(c, `Sąskaita ${order.order_number}`, "Jūsų sąskaita",
      p(`Sveiki, ${esc(client.name)},`) + p(`Siunčiame sąskaitą už užsakymą <strong>${esc(order.order_number)}</strong>. Ji pridedama prie šio laiško PDF formatu.`) + summary(c) +
      (order.payment_status === "paid" ? p("Užsakymas apmokėtas pilnai. Dėkojame!") : p("Mokėjimo rekvizitai nurodyti pridėtoje sąskaitoje."))),
  };
}
