"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { createClient, requireUser } from "@/lib/supabase/server";
import { getOrderFull, getSettings } from "@/lib/data";
import { renderStatusEmail, renderInvoiceEmail, type RenderedEmail } from "@/lib/email/templates";
import { generateInvoicePdf, type Lang } from "@/lib/pdf/invoice";
import { sendEmail } from "@/lib/email/send";
import { statusHasEmail, paymentFromAmounts } from "@/lib/status";
import { num } from "@/lib/format";
import type { DeliveryType, OrderStatus } from "@/lib/types";

const STATUSES = ["new", "paid", "in_production", "ready", "done"] as const;

async function appUrl() {
  if (process.env.NEXT_PUBLIC_APP_URL) return process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
}

// ───────────── Auth ─────────────
export async function login(fd: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: String(fd.get("email")), password: String(fd.get("password")) });
  if (error) redirect("/login?error=1");
  redirect("/");
}
export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

// ───────────── Klientai ─────────────
const clientSchema = z.object({ name: z.string().trim().min(1, "Įveskite vardą"), email: z.string().trim().email("Neteisingas el. paštas").or(z.literal("")), phone: z.string().trim(), address: z.string().trim(), notes: z.string() });

export async function saveClient(fd: FormData) {
  const { supabase } = await requireUser();
  const parsed = clientSchema.safeParse({ name: fd.get("name") ?? "", email: fd.get("email") ?? "", phone: fd.get("phone") ?? "", address: fd.get("address") ?? "", notes: fd.get("notes") ?? "" });
  const id = String(fd.get("id") ?? "");
  const next = String(fd.get("next") ?? "");
  if (!parsed.success) redirect(`/clients/${id || "new"}?error=${encodeURIComponent(parsed.error.issues[0].message)}${next ? `&next=${encodeURIComponent(next)}` : ""}`);
  if (!parsed.data.email && !parsed.data.phone) redirect(`/clients/${id || "new"}?error=${encodeURIComponent("Nurodykite telefoną arba el. paštą")}${next ? `&next=${encodeURIComponent(next)}` : ""}`);
  const row = { name: parsed.data.name, email: parsed.data.email ? parsed.data.email.toLowerCase() : null, phone: parsed.data.phone || null, address: parsed.data.address || null, notes: parsed.data.notes || null };
  let clientId = id;
  if (id) { const { error } = await supabase.from("clients").update(row).eq("id", id); if (error) throw new Error(error.message); }
  else { const { data, error } = await supabase.from("clients").insert(row).select("id").single(); if (error) throw new Error(error.message); clientId = data.id; }
  revalidatePath("/clients");
  if (next.startsWith("/orders/")) redirect(`${next}${next.includes("?") ? "&" : "?"}client=${clientId}`);
  redirect(`/clients/${clientId}`);
}

export async function deleteClient(fd: FormData) {
  const { supabase } = await requireUser();
  const id = String(fd.get("id"));
  const { error } = await supabase.from("clients").delete().eq("id", id);
  if (error) redirect(`/clients/${id}?error=${encodeURIComponent("Negalima ištrinti – klientas turi užsakymų.")}`);
  revalidatePath("/clients");
  redirect("/clients");
}

// ───────────── Užsakymai ─────────────
const itemSchema = z.object({ description: z.string().trim().min(1), qty: z.number().positive(), unit_price: z.number().min(0) });

export async function saveOrder(fd: FormData) {
  const { supabase } = await requireUser();
  const id = String(fd.get("id") ?? "");
  const back = (msg: string) => redirect(`/orders/${id ? `${id}/edit` : "new"}?error=${encodeURIComponent(msg)}`);

  let clientId = String(fd.get("client_id") ?? "");
  if (!clientId) {
    // Naujas klientas tiesiai užsakymo formoje
    const name = String(fd.get("new_client_name") ?? "").trim();
    const email = String(fd.get("new_client_email") ?? "").trim().toLowerCase();
    const phone = String(fd.get("new_client_phone") ?? "").trim();
    const address = String(fd.get("new_client_address") ?? "").trim();
    if (!name) back("Įveskite kliento vardą");
    if (!email && !phone) back("Nurodykite kliento telefoną arba el. paštą");
    if (email && !z.string().email().safeParse(email).success) back("Neteisingas kliento el. paštas");
    // Jei toks klientas jau yra (pagal el. paštą arba telefoną) – naudojame jį, kad nesidubliuotų
    let found: string | undefined;
    if (email) found = (await supabase.from("clients").select("id").eq("email", email).limit(1)).data?.[0]?.id;
    if (!found && phone) found = (await supabase.from("clients").select("id").eq("phone", phone).limit(1)).data?.[0]?.id;
    if (found) clientId = found;
    else {
      const { data, error } = await supabase.from("clients").insert({ name, email: email || null, phone: phone || null, address: address || null }).select("id").single();
      if (error) throw new Error(error.message);
      clientId = data.id;
    }
  }

  let rawItems: unknown[] = [];
  try { rawItems = JSON.parse(String(fd.get("items") ?? "[]")); } catch { /* tuščia */ }
  const items = rawItems.map((r) => { const x = r as Record<string, unknown>; return itemSchema.safeParse({ description: x.description, qty: num(String(x.qty), 0), unit_price: num(String(x.unit_price), 0) }); })
    .filter((r) => r.success).map((r) => r.data!);
  if (!items.length) back("Pridėkite bent vieną poziciją");

  const delivery = String(fd.get("delivery_type") ?? "pickup") as DeliveryType;
  const yearRaw = String(fd.get("car_year") ?? "").trim();
  const row = {
    client_id: clientId,
    car_make: String(fd.get("car_make") ?? "").trim() || null,
    car_model: String(fd.get("car_model") ?? "").trim() || null,
    car_year: yearRaw ? Math.round(num(yearRaw)) : null,
    car_vin: String(fd.get("car_vin") ?? "").trim().toUpperCase() || null,
    delivery_type: delivery,
    delivery_address: delivery === "pickup" ? null : String(fd.get("delivery_address") ?? "").trim() || null,
    shipping_price: delivery === "pickup" ? 0 : Math.max(0, num(fd.get("shipping_price"))),
    notes: String(fd.get("notes") ?? "").trim() || null,
  };

  let orderId = id;
  if (id) {
    const { error } = await supabase.from("orders").update(row).eq("id", id);
    if (error) throw new Error(error.message);
    await supabase.from("order_items").delete().eq("order_id", id);
  } else {
    const { data, error } = await supabase.from("orders").insert(row).select("id").single();
    if (error) throw new Error(error.message);
    orderId = data.id;
    await supabase.from("order_status_history").insert({ order_id: orderId, from_status: null, to_status: "new" });
  }
  const { error: itemsErr } = await supabase.from("order_items").insert(items.map((it, i) => ({ ...it, order_id: orderId, position: i })));
  if (itemsErr) throw new Error(itemsErr.message);

  // Apmokėjimas (po to, kai trigeris perskaičiavo total)
  const { data: o } = await supabase.from("orders").select("total").eq("id", orderId).single();
  const total = Number(o?.total ?? 0);
  let payment = String(fd.get("payment_status") ?? "unpaid") as "unpaid" | "partial" | "paid";
  let paid = num(fd.get("amount_paid"));
  if (payment === "unpaid") paid = 0;
  else if (payment === "paid") paid = total;
  else { paid = Math.min(Math.max(paid, 0), total); payment = paymentFromAmounts(total, paid); }
  await supabase.from("orders").update({ payment_status: payment, amount_paid: paid }).eq("id", orderId);

  revalidatePath("/", "layout");
  redirect(`/orders/${orderId}`);
}

export async function deleteOrder(fd: FormData) {
  const { supabase } = await requireUser();
  const id = String(fd.get("id"));
  const { data: photos } = await supabase.from("order_photos").select("storage_path").eq("order_id", id);
  if (photos?.length) await supabase.storage.from("order-photos").remove(photos.map((p) => p.storage_path));
  await supabase.from("orders").delete().eq("id", id);
  revalidatePath("/", "layout");
  redirect("/orders");
}

export async function setPayment(fd: FormData) {
  const { supabase } = await requireUser();
  const id = String(fd.get("id"));
  const { data: o } = await supabase.from("orders").select("total").eq("id", id).single();
  const total = Number(o?.total ?? 0);
  const mode = String(fd.get("mode"));
  const paid = mode === "paid" ? total : mode === "unpaid" ? 0 : Math.min(total, Math.max(0, num(fd.get("amount"))));
  await supabase.from("orders").update({ amount_paid: paid, payment_status: paymentFromAmounts(total, paid) }).eq("id", id);
  revalidatePath("/", "layout");
}

// ───────────── Statusas + el. laiškas ─────────────
export type PreviewResult = { subject: string; html: string; to: string | null } | { none: true; reason: string };

export async function previewStatusEmail(orderId: string, to: OrderStatus, tracking: string, invoiceLang: Lang | null = null): Promise<PreviewResult> {
  await requireUser();
  if (!STATUSES.includes(to)) return { none: true, reason: "Neteisingas statusas" };
  const order = await getOrderFull(orderId);
  if (!order) return { none: true, reason: "Užsakymas nerastas" };
  if (!statusHasEmail(to, order.delivery_type)) return { none: true, reason: "Šiam statusui laiškas nesiunčiamas." };
  const r = renderStatusEmail(to, { order, items: order.items, client: order.client, settings: await getSettings(), tracking, appUrl: await appUrl(), invoiceLang });
  if (!r) return { none: true, reason: "Šiam statusui laiškas nesiunčiamas." };
  return { ...r, to: order.client.email };
}

export type ChangeResult = { ok: true; email: "sent" | "skipped" | "failed" | "no-email-address"; error?: string } | { ok: false; error: string };

export async function changeStatus(orderId: string, to: OrderStatus, opts: { sendEmail: boolean; tracking?: string; markPaid?: boolean; attachInvoice?: Lang | null }): Promise<ChangeResult> {
  const { supabase } = await requireUser();
  if (!STATUSES.includes(to)) return { ok: false, error: "Neteisingas statusas" };
  const order = await getOrderFull(orderId);
  if (!order) return { ok: false, error: "Užsakymas nerastas" };
  if (order.status === to) return { ok: true, email: "skipped" };

  const patch: Record<string, unknown> = { status: to };
  const tracking = opts.tracking?.trim();
  if (to === "done" && tracking) patch.tracking_number = tracking;
  if (opts.markPaid && order.payment_status !== "paid") { patch.payment_status = "paid"; patch.amount_paid = order.total; }
  const { error } = await supabase.from("orders").update(patch).eq("id", orderId);
  if (error) return { ok: false, error: error.message };
  await supabase.from("order_status_history").insert({ order_id: orderId, from_status: order.status, to_status: to });
  revalidatePath("/", "layout");

  if (!opts.sendEmail || !statusHasEmail(to, order.delivery_type)) return { ok: true, email: "skipped" };
  if (!order.client.email) return { ok: true, email: "no-email-address" };

  const updated = { ...order, ...(patch as object) } as typeof order;
  const settings = await getSettings();
  const lang = opts.attachInvoice === "en" ? "en" : opts.attachInvoice === "lt" ? "lt" : null;
  const mail: RenderedEmail | null = renderStatusEmail(to, { order: updated, items: order.items, client: order.client, settings, tracking: tracking || order.tracking_number, appUrl: await appUrl(), invoiceLang: lang });
  if (!mail) return { ok: true, email: "skipped" };
  let attachments: { filename: string; content: Uint8Array }[] | undefined;
  if (lang) {
    try { attachments = [{ filename: `${order.order_number}.pdf`, content: await generateInvoicePdf({ order: updated, items: order.items, client: order.client, settings, lang }) }]; }
    catch (e) { return { ok: true, email: "failed", error: "Nepavyko sugeneruoti sąskaitos PDF: " + (e instanceof Error ? e.message : String(e)) }; }
  }
  const res = await sendEmail({ to: order.client.email, subject: mail.subject, html: mail.html, attachments });
  await supabase.from("email_log").insert({
    order_id: orderId, to_status: to, to_email: order.client.email, subject: mail.subject, html: mail.html,
    resend_id: res.ok ? res.id : null, success: res.ok, error: res.ok ? null : res.error, attachment_name: attachments?.[0]?.filename ?? null,
  });
  revalidatePath(`/orders/${orderId}`);
  return res.ok ? { ok: true, email: "sent" } : { ok: true, email: "failed", error: res.error };
}

export async function getLoggedEmailHtml(id: string): Promise<string> {
  const { supabase } = await requireUser();
  const { data } = await supabase.from("email_log").select("html").eq("id", id).single();
  return data?.html ?? "";
}

// ───────────── Nuotraukos ─────────────
export async function registerPhoto(orderId: string, path: string) {
  const { supabase } = await requireUser();
  if (!path.startsWith(`${orderId}/`)) throw new Error("Neteisingas kelias");
  const { error } = await supabase.from("order_photos").insert({ order_id: orderId, storage_path: path });
  if (error) throw new Error(error.message);
  revalidatePath(`/orders/${orderId}`);
}
export async function deletePhoto(fd: FormData) {
  const { supabase } = await requireUser();
  const id = String(fd.get("id")); const orderId = String(fd.get("order_id"));
  const { data } = await supabase.from("order_photos").select("storage_path").eq("id", id).single();
  if (data) await supabase.storage.from("order-photos").remove([data.storage_path]);
  await supabase.from("order_photos").delete().eq("id", id);
  revalidatePath(`/orders/${orderId}`);
}

// ───────────── Nustatymai ─────────────
export async function saveSettings(fd: FormData) {
  const { supabase } = await requireUser();
  const s = (k: string) => String(fd.get(k) ?? "").trim();
  const { error } = await supabase.from("settings").update({
    company_name: s("company_name"), company_code: s("company_code"), vat_code: s("vat_code"), address: s("address"), phone: s("phone"), email: s("email"),
    website: s("website"), iban: s("iban").replace(/\s+/g, ""), bank_name: s("bank_name"), swift: s("swift"), pickup_address: s("pickup_address"),
    pickup_hours: s("pickup_hours"), invoice_note: s("invoice_note"), invoice_note_en: s("invoice_note_en"), contact_name: s("contact_name"), beneficiary: s("beneficiary"), vat_rate: Math.min(100, Math.max(0, num(fd.get("vat_rate")))),
  }).eq("id", true);
  if (error) throw new Error(error.message);
  redirect("/settings?saved=1");
}

// ───────────── Paslaugų katalogas ─────────────
export async function saveService(fd: FormData) {
  const { supabase } = await requireUser();
  const id = String(fd.get("id") ?? "");
  const name = String(fd.get("name") ?? "").trim();
  if (!name) redirect(`/services/${id || "new"}?error=${encodeURIComponent("Įveskite pavadinimą")}`);
  const row: Record<string, unknown> = {
    name, description: String(fd.get("description") ?? "").trim() || null,
    default_price: Math.max(0, num(fd.get("default_price"))), active: fd.get("active") === "on",
  };
  const photo = String(fd.get("photo_path") ?? "");
  if (photo) row.photo_path = photo;
  if (id) { const { error } = await supabase.from("services").update(row).eq("id", id); if (error) throw new Error(error.message); }
  else { const { error } = await supabase.from("services").insert(row); if (error) throw new Error(error.message); }
  revalidatePath("/", "layout");
  redirect("/services");
}
export async function deleteService(fd: FormData) {
  const { supabase } = await requireUser();
  const id = String(fd.get("id"));
  const { data } = await supabase.from("services").select("photo_path").eq("id", id).single();
  if (data?.photo_path) await supabase.storage.from("order-photos").remove([data.photo_path]);
  await supabase.from("services").delete().eq("id", id);
  revalidatePath("/", "layout");
  redirect("/services");
}

// ───────────── Sąskaita el. paštu (be statuso keitimo) ─────────────
export async function previewInvoiceEmail(orderId: string, lang: Lang): Promise<{ subject: string; html: string; to: string | null; filename: string } | { none: true; reason: string }> {
  await requireUser();
  const order = await getOrderFull(orderId);
  if (!order) return { none: true, reason: "Užsakymas nerastas" };
  const r = renderInvoiceEmail({ order, items: order.items, client: order.client, settings: await getSettings(), appUrl: await appUrl() }, lang === "en" ? "en" : "lt");
  return { ...r, to: order.client.email, filename: `${order.order_number}.pdf` };
}

export async function sendInvoiceEmail(orderId: string, lang: Lang): Promise<{ ok: true } | { ok: false; error: string }> {
  const { supabase } = await requireUser();
  const l: Lang = lang === "en" ? "en" : "lt";
  const order = await getOrderFull(orderId);
  if (!order) return { ok: false, error: "Užsakymas nerastas" };
  if (!order.client.email) return { ok: false, error: "Klientas neturi el. pašto adreso" };
  const settings = await getSettings();
  const mail = renderInvoiceEmail({ order, items: order.items, client: order.client, settings, appUrl: await appUrl() }, l);
  let pdf: Uint8Array;
  try { pdf = await generateInvoicePdf({ order, items: order.items, client: order.client, settings, lang: l }); }
  catch (e) { return { ok: false, error: "Nepavyko sugeneruoti PDF: " + (e instanceof Error ? e.message : String(e)) }; }
  const filename = `${order.order_number}.pdf`;
  const res = await sendEmail({ to: order.client.email, subject: mail.subject, html: mail.html, attachments: [{ filename, content: pdf }] });
  await supabase.from("email_log").insert({ order_id: orderId, to_status: null, to_email: order.client.email, subject: mail.subject, html: mail.html, resend_id: res.ok ? res.id : null, success: res.ok, error: res.ok ? null : res.error, attachment_name: filename });
  revalidatePath(`/orders/${orderId}`);
  return res.ok ? { ok: true } : { ok: false, error: res.error };
}
