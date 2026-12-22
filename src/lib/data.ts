import { createClient } from "./supabase/server";
import type { Client, EmailLog, Order, OrderItem, Settings } from "./types";

export async function getSettings(): Promise<Settings> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("settings").select("*").single();
  if (error || !data) throw new Error("Nepavyko nuskaityti nustatymų: " + error?.message);
  return data as Settings;
}

export type OrderFull = Order & { client: Client; items: OrderItem[] };

export async function getOrderFull(id: string): Promise<OrderFull | null> {
  const supabase = await createClient();
  const { data: order } = await supabase.from("orders").select("*, client:clients(*)").eq("id", id).maybeSingle();
  if (!order) return null;
  const { data: items } = await supabase.from("order_items").select("*").eq("order_id", id).order("position");
  return { ...(order as unknown as Order & { client: Client }), items: (items ?? []) as OrderItem[] };
}

export async function getOrderExtras(id: string) {
  const supabase = await createClient();
  const [photos, emails, history] = await Promise.all([
    supabase.from("order_photos").select("*").eq("order_id", id).order("created_at"),
    supabase.from("email_log").select("id,order_id,to_status,to_email,subject,success,error,sent_at,attachment_name").eq("order_id", id).order("sent_at", { ascending: false }),
    supabase.from("order_status_history").select("*").eq("order_id", id).order("changed_at", { ascending: false }),
  ]);
  const rows = photos.data ?? [];
  const signed = rows.length ? (await supabase.storage.from("order-photos").createSignedUrls(rows.map((r) => r.storage_path), 3600)).data ?? [] : [];
  return {
    photos: rows.map((r, i) => ({ id: r.id as string, url: signed[i]?.signedUrl ?? "" })),
    emails: (emails.data ?? []) as EmailLog[],
    history: (history.data ?? []) as { id: string; from_status: string | null; to_status: string; changed_at: string }[],
  };
}

export type ServiceWithUrl = import("./types").Service & { photoUrl: string | null };
export async function getServices(includeInactive = false): Promise<ServiceWithUrl[]> {
  const supabase = await createClient();
  let q = supabase.from("services").select("*").order("sort").order("name");
  if (!includeInactive) q = q.eq("active", true);
  const { data } = await q;
  const rows = (data ?? []) as import("./types").Service[];
  const withPhoto = rows.filter((r) => r.photo_path);
  const signed = withPhoto.length ? (await supabase.storage.from("order-photos").createSignedUrls(withPhoto.map((r) => r.photo_path!), 3600)).data ?? [] : [];
  const map = new Map(withPhoto.map((r, i) => [r.id, signed[i]?.signedUrl ?? null]));
  return rows.map((r) => ({ ...r, photoUrl: map.get(r.id) ?? null }));
}
