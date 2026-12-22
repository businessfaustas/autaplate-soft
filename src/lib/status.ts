import type { DeliveryType, OrderStatus, PaymentStatus } from "./types";

export const STATUS_FLOW: OrderStatus[] = ["new", "paid", "in_production", "ready", "done"];

export function statusLabel(s: OrderStatus, delivery: DeliveryType = "omniva"): string {
  switch (s) {
    case "new": return "Naujas";
    case "paid": return "Apmokėta";
    case "in_production": return "Gaminama";
    case "ready": return "Paruošta";
    case "done": return delivery === "pickup" ? "Atiduota" : "Išsiųsta";
  }
}
/** Etiketė, kai pristatymo tipas nežinomas (pvz., stulpelių antraštės). */
export const STATUS_GROUP_LABEL: Record<OrderStatus, string> = {
  new: "Naujas", paid: "Apmokėta", in_production: "Gaminama", ready: "Paruošta", done: "Išsiųsta / Atiduota",
};

export function nextStatus(s: OrderStatus): OrderStatus | null {
  const i = STATUS_FLOW.indexOf(s);
  return i >= 0 && i < STATUS_FLOW.length - 1 ? STATUS_FLOW[i + 1] : null;
}

/** Ar šio statuso pakeitimas turi siųsti laišką klientui. Atiduota (atsiėmimas) laiško nesiunčia. */
export function statusHasEmail(to: OrderStatus, delivery: DeliveryType): boolean {
  if (to === "paid" || to === "ready") return true;
  if (to === "done") return delivery !== "pickup";
  return false;
}

export const STATUS_COLORS: Record<OrderStatus, string> = {
  new: "bg-zinc-700 text-zinc-100",
  paid: "bg-sky-900 text-sky-200",
  in_production: "bg-amber-900 text-amber-200",
  ready: "bg-emerald-900 text-emerald-200",
  done: "bg-zinc-800 text-zinc-400",
};

export const PAYMENT_LABEL: Record<PaymentStatus, string> = { unpaid: "Neapmokėta", partial: "Dalinai apmokėta", paid: "Apmokėta" };
export const DELIVERY_LABEL: Record<DeliveryType, string> = { pickup: "Atsiėmimas vietoje", omniva: "Omniva paštomatas", dpd: "DPD paštomatas" };

export const WAITING_DAYS = 3;
export function daysSince(iso: string, now = Date.now()): number {
  return Math.floor((now - new Date(iso).getTime()) / 86_400_000);
}
/** Užsakymas „stovi“ – nebaigtas ir status nesikeitė ilgiau nei WAITING_DAYS dienų. */
export function isStale(o: { status: OrderStatus; status_changed_at: string }, now = Date.now()): boolean {
  return o.status !== "done" && now - new Date(o.status_changed_at).getTime() > WAITING_DAYS * 86_400_000;
}

export function paymentFromAmounts(total: number, paid: number): PaymentStatus {
  if (paid <= 0) return "unpaid";
  return paid + 0.005 >= total ? "paid" : "partial";
}
