"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { saveOrder } from "@/app/actions";
import { eur } from "@/lib/format";
import type { Client, DeliveryType, Order, OrderItem, PaymentStatus } from "@/lib/types";

type Item = { description: string; qty: string; unit_price: string };
const emptyItem = (): Item => ({ description: "", qty: "1", unit_price: "" });
const n = (s: string) => { const v = parseFloat(s.replace(",", ".")); return Number.isFinite(v) ? v : 0; };

export function OrderForm({ order, items, clients, presetClient, error }: { order?: Order; items?: OrderItem[]; clients: Pick<Client, "id" | "name" | "email" | "phone">[]; presetClient?: string; error?: string }) {
  const [clientId, setClientId] = useState(presetClient ?? order?.client_id ?? "");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Item[]>(items?.length ? items.map((i) => ({ description: i.description, qty: String(i.qty), unit_price: String(i.unit_price) })) : [emptyItem()]);
  const [delivery, setDelivery] = useState<DeliveryType>(order?.delivery_type ?? "pickup");
  const [shipping, setShipping] = useState(String(order?.shipping_price ?? "0"));
  const [payment, setPayment] = useState<PaymentStatus>(order?.payment_status ?? "unpaid");
  const [paid, setPaid] = useState(String(order?.amount_paid ?? "0"));

  const client = clients.find((c) => c.id === clientId);
  const matches = useMemo(() => clients.filter((c) => !q || `${c.name} ${c.email ?? ""} ${c.phone ?? ""}`.toLowerCase().includes(q.toLowerCase())).slice(0, 8), [clients, q]);
  const itemsTotal = rows.reduce((a, r) => a + n(r.qty) * n(r.unit_price), 0);
  const total = itemsTotal + (delivery === "pickup" ? 0 : n(shipping));
  const set = (i: number, k: keyof Item, v: string) => setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const next = `/orders/${order ? `${order.id}/edit` : "new"}`;

  return (
    <form action={saveOrder} className="space-y-5">
      {order && <input type="hidden" name="id" value={order.id} />}
      <input type="hidden" name="client_id" value={clientId} />
      <input type="hidden" name="items" value={JSON.stringify(rows.filter((r) => r.description.trim()))} />
      {error && <p className="rounded-lg border border-red-700 bg-red-950/40 p-3 text-sm text-red-300">{error}</p>}

      <section className="card space-y-3">
        <h2 className="font-bold">Klientas</h2>
        {client ? (
          <div className="flex items-center justify-between rounded-lg border border-line bg-panel2 p-3">
            <div><p className="font-semibold">{client.name}</p><p className="text-xs text-zinc-400">{[client.email, client.phone].filter(Boolean).join(" · ") || "Kontaktų nėra"}</p></div>
            <button type="button" className="btn btn-sm" onClick={() => setClientId("")}>Keisti</button>
          </div>
        ) : (
          <div className="relative">
            <input className="input" placeholder="Ieškoti kliento…" value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} />
            {open && (
              <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border border-line bg-panel2 shadow-xl">
                {matches.map((c) => (
                  <button type="button" key={c.id} className="block w-full px-3 py-2.5 text-left hover:bg-zinc-800" onClick={() => { setClientId(c.id); setOpen(false); }}>
                    <span className="font-medium">{c.name}</span> <span className="text-xs text-zinc-400">{c.email}</span>
                  </button>
                ))}
                <Link href={`/clients/new?next=${encodeURIComponent(next)}`} className="block border-t border-line px-3 py-2.5 text-brand hover:bg-zinc-800">+ Naujas klientas</Link>
              </div>
            )}
          </div>
        )}
      </section>

      <section className="card space-y-3">
        <h2 className="font-bold">Automobilis</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div><label className="label">Markė</label><input name="car_make" className="input" defaultValue={order?.car_make ?? ""} /></div>
          <div><label className="label">Modelis</label><input name="car_model" className="input" defaultValue={order?.car_model ?? ""} /></div>
          <div><label className="label">Metai</label><input name="car_year" inputMode="numeric" className="input" defaultValue={order?.car_year ?? ""} /></div>
          <div><label className="label">VIN (nebūtina)</label><input name="car_vin" className="input uppercase" defaultValue={order?.car_vin ?? ""} /></div>
        </div>
      </section>

      <section className="card space-y-3">
        <h2 className="font-bold">Pozicijos</h2>
        <div className="space-y-3">
          {rows.map((r, i) => (
            <div key={i} className="grid grid-cols-[1fr_5rem_6.5rem_auto] items-end gap-2">
              <div><label className="label">{i === 0 ? "Aprašymas" : <span className="sr-only">Aprašymas</span>}</label><input className="input" value={r.description} onChange={(e) => set(i, "description", e.target.value)} placeholder="pvz. Emblema „BMW“ juoda" /></div>
              <div><label className="label">{i === 0 ? "Kiekis" : <span className="sr-only">Kiekis</span>}</label><input className="input" inputMode="decimal" value={r.qty} onChange={(e) => set(i, "qty", e.target.value)} /></div>
              <div><label className="label">{i === 0 ? "Kaina €" : <span className="sr-only">Kaina</span>}</label><input className="input" inputMode="decimal" value={r.unit_price} onChange={(e) => set(i, "unit_price", e.target.value)} /></div>
              <button type="button" aria-label="Pašalinti" className="btn mb-px px-3" onClick={() => setRows((x) => (x.length > 1 ? x.filter((_, j) => j !== i) : [emptyItem()]))}>✕</button>
            </div>
          ))}
        </div>
        <button type="button" className="btn btn-sm" onClick={() => setRows((r) => [...r, emptyItem()])}>+ Pridėti poziciją</button>
      </section>

      <section className="card space-y-3">
        <h2 className="font-bold">Pristatymas</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <div><label className="label">Būdas</label>
            <select name="delivery_type" className="input" value={delivery} onChange={(e) => setDelivery(e.target.value as DeliveryType)}>
              <option value="pickup">Atsiėmimas vietoje</option><option value="omniva">Omniva paštomatas</option><option value="dpd">DPD paštomatas</option>
            </select></div>
          {delivery !== "pickup" && (<>
            <div className="sm:col-span-1"><label className="label">Paštomato adresas</label><input name="delivery_address" className="input" defaultValue={order?.delivery_address ?? ""} placeholder="pvz. Maxima, Taikos pr. 61, Klaipėda" /></div>
            <div><label className="label">Siuntimo kaina €</label><input name="shipping_price" className="input" inputMode="decimal" value={shipping} onChange={(e) => setShipping(e.target.value)} /></div>
          </>)}
        </div>
      </section>

      <section className="card space-y-3">
        <h2 className="font-bold">Apmokėjimas</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <div><label className="label">Būsena</label>
            <select name="payment_status" className="input" value={payment} onChange={(e) => setPayment(e.target.value as PaymentStatus)}>
              <option value="unpaid">Neapmokėta</option><option value="partial">Dalinai apmokėta</option><option value="paid">Apmokėta</option>
            </select></div>
          {payment === "partial" && <div><label className="label">Sumokėta €</label><input name="amount_paid" className="input" inputMode="decimal" value={paid} onChange={(e) => setPaid(e.target.value)} /></div>}
        </div>
        <p className="text-right text-lg">Iš viso: <strong className="text-brand">{eur(total)}</strong></p>
      </section>

      <section className="card"><label className="label">Vidinės pastabos</label><textarea name="notes" rows={3} className="input" defaultValue={order?.notes ?? ""} /></section>

      <div className="flex gap-2">
        <Link href={order ? `/orders/${order.id}` : "/orders"} className="btn flex-1">Atšaukti</Link>
        <button className="btn btn-red flex-[2]">{order ? "Išsaugoti" : "Sukurti užsakymą"}</button>
      </div>
    </form>
  );
}
