"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { saveOrder } from "@/app/actions";
import { eur } from "@/lib/format";
import type { Client, DeliveryType, Order, OrderItem, PaymentStatus } from "@/lib/types";
import type { ServiceWithUrl } from "@/lib/data";

type Item = { description: string; qty: string; unit_price: string };
const emptyItem = (): Item => ({ description: "", qty: "1", unit_price: "" });
const n = (s: string) => { const v = parseFloat(s.replace(",", ".")); return Number.isFinite(v) ? v : 0; };

export function OrderForm({ order, items, clients, services, presetClient, error }: {
  order?: Order; items?: OrderItem[]; clients: Pick<Client, "id" | "name" | "email" | "phone">[]; services: ServiceWithUrl[]; presetClient?: string; error?: string;
}) {
  const startExisting = !!(order || presetClient);
  const [mode, setMode] = useState<"new" | "existing">(startExisting || !clients.length ? (startExisting ? "existing" : "new") : "new");
  const [clientId, setClientId] = useState(presetClient ?? order?.client_id ?? "");
  const [q, setQ] = useState("");
  const [nc, setNc] = useState({ name: "", phone: "", email: "", address: "" });
  const [rows, setRows] = useState<Item[]>(items?.length ? items.map((i) => ({ description: i.description, qty: String(i.qty), unit_price: String(i.unit_price) })) : [emptyItem()]);
  const [delivery, setDelivery] = useState<DeliveryType>(order?.delivery_type ?? "pickup");
  const [shipping, setShipping] = useState(String(order?.shipping_price ?? "0"));
  const [payment, setPayment] = useState<PaymentStatus>(order?.payment_status ?? "unpaid");
  const [paid, setPaid] = useState(String(order?.amount_paid ?? "0"));
  const [localErr, setLocalErr] = useState<string | null>(null);

  const client = clients.find((c) => c.id === clientId);
  const matches = useMemo(() => clients.filter((c) => !q || `${c.name} ${c.email ?? ""} ${c.phone ?? ""}`.toLowerCase().includes(q.toLowerCase())).slice(0, 8), [clients, q]);
  const itemsTotal = rows.reduce((a, r) => a + n(r.qty) * n(r.unit_price), 0);
  const total = itemsTotal + (delivery === "pickup" ? 0 : n(shipping));
  const set = (i: number, k: keyof Item, v: string) => setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x)));

  const addService = (s: ServiceWithUrl) => setRows((r) => {
    const i = r.findIndex((x) => x.description === s.name && n(x.unit_price) === Number(s.default_price));
    if (i >= 0) return r.map((x, j) => (j === i ? { ...x, qty: String(n(x.qty) + 1) } : x));
    const blank = r.findIndex((x) => !x.description.trim() && !x.unit_price.trim());
    const row = { description: s.name, qty: "1", unit_price: String(Number(s.default_price) || "") };
    if (blank >= 0) return r.map((x, j) => (j === blank ? row : x));
    return [...r, row];
  });

  const validate = (e: React.FormEvent<HTMLFormElement>) => {
    setLocalErr(null);
    let msg: string | null = null;
    if (mode === "new" && !nc.name.trim()) msg = "Įveskite kliento vardą";
    else if (mode === "new" && !nc.phone.trim() && !nc.email.trim()) msg = "Nurodykite telefoną arba el. paštą";
    else if (mode === "existing" && !clientId) msg = "Pasirinkite klientą";
    else if (!rows.some((r) => r.description.trim())) msg = "Pasirinkite paslaugą arba pridėkite poziciją";
    if (msg) { e.preventDefault(); setLocalErr(msg); window.scrollTo({ top: 0, behavior: "smooth" }); }
  };

  return (
    <form action={saveOrder} onSubmit={validate} className="space-y-5">
      {order && <input type="hidden" name="id" value={order.id} />}
      <input type="hidden" name="client_id" value={mode === "existing" ? clientId : ""} />
      <input type="hidden" name="items" value={JSON.stringify(rows.filter((r) => r.description.trim()))} />
      {(localErr || error) && <p className="rounded-lg border border-red-700 bg-red-950/40 p-3 text-sm text-red-300">{localErr || error}</p>}

      {/* 1. KLIENTAS */}
      <section className="card space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-bold">1. Klientas</h2>
          {clients.length > 0 && (
            <div className="flex overflow-hidden rounded-lg border border-line text-xs">
              <button type="button" onClick={() => setMode("new")} className={`px-3 py-1.5 ${mode === "new" ? "bg-brand text-white" : "text-zinc-300"}`}>Naujas</button>
              <button type="button" onClick={() => setMode("existing")} className={`px-3 py-1.5 ${mode === "existing" ? "bg-brand text-white" : "text-zinc-300"}`}>Esamas</button>
            </div>
          )}
        </div>
        {mode === "new" ? (
          <div className="space-y-3">
            <div><label className="label">Vardas / įmonė</label><input name="new_client_name" className="input" value={nc.name} onChange={(e) => setNc({ ...nc, name: e.target.value })} autoComplete="off" /></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="label">Telefonas</label><input name="new_client_phone" type="tel" inputMode="tel" className="input" value={nc.phone} onChange={(e) => setNc({ ...nc, phone: e.target.value })} /></div>
              <div><label className="label">El. paštas</label><input name="new_client_email" type="email" inputMode="email" className="input" value={nc.email} onChange={(e) => setNc({ ...nc, email: e.target.value })} /></div>
            </div>
            <p className="text-xs text-zinc-500">Pakanka telefono arba el. pašto, galima abu. Jei toks klientas jau yra, bus panaudotas esamas.</p>
            <details className="text-sm"><summary className="cursor-pointer text-zinc-400">+ Adresas sąskaitai (nebūtina)</summary>
              <textarea name="new_client_address" rows={3} className="input mt-2" placeholder={"Gatvė, nr.\nPašto kodas, miestas\nŠalis"} value={nc.address} onChange={(e) => setNc({ ...nc, address: e.target.value })} /></details>
          </div>
        ) : client ? (
          <div className="flex items-center justify-between rounded-lg border border-line bg-panel2 p-3">
            <div><p className="font-semibold">{client.name}</p><p className="text-xs text-zinc-400">{[client.email, client.phone].filter(Boolean).join(" · ") || "Kontaktų nėra"}</p></div>
            <button type="button" className="btn btn-sm" onClick={() => setClientId("")}>Keisti</button>
          </div>
        ) : (
          <div>
            <input className="input" placeholder="Ieškoti kliento pagal vardą, telefoną, el. paštą…" value={q} onChange={(e) => setQ(e.target.value)} />
            <div className="mt-2 overflow-hidden rounded-lg border border-line">
              {matches.map((c) => (
                <button type="button" key={c.id} className="block w-full border-b border-line px-3 py-2.5 text-left last:border-0 hover:bg-zinc-800" onClick={() => setClientId(c.id)}>
                  <span className="font-medium">{c.name}</span> <span className="text-xs text-zinc-400">{[c.phone, c.email].filter(Boolean).join(" · ")}</span>
                </button>
              ))}
              {!matches.length && <p className="p-3 text-sm text-zinc-500">Nerasta. <button type="button" className="text-brand" onClick={() => setMode("new")}>Sukurti naują</button></p>}
            </div>
          </div>
        )}
      </section>

      {/* 2. PASLAUGA */}
      <section className="card space-y-3">
        <div className="flex items-center justify-between"><h2 className="font-bold">2. Paslauga</h2><Link href="/services" className="text-xs text-zinc-400 hover:text-white">Tvarkyti paslaugas →</Link></div>
        {services.length ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {services.map((s) => (
              <button type="button" key={s.id} onClick={() => addService(s)} className="group overflow-hidden rounded-xl border border-line bg-panel2 text-left transition hover:border-brand active:scale-[.98]">
                <div className="aspect-[4/3] bg-black">
                  {s.photoUrl ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={s.photoUrl} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-3xl text-zinc-700">▣</div>}
                </div>
                <div className="p-2.5"><p className="text-sm font-semibold leading-tight">{s.name}</p><p className="text-xs text-brand">{Number(s.default_price) > 0 ? eur(s.default_price) : "kaina rankiniu būdu"}</p></div>
              </button>
            ))}
          </div>
        ) : (
          <p className="rounded-lg border border-dashed border-line p-4 text-sm text-zinc-400">Paslaugų dar nėra. <Link href="/services/new" className="text-brand">Pridėkite pirmą paslaugą su nuotrauka</Link> – tada čia jas pasirinksite vienu paspaudimu. Kol kas pozicijas galite įvesti rankiniu būdu žemiau.</p>
        )}

        <div className="space-y-3 pt-1">
          {rows.map((r, i) => (
            <div key={i} className="grid grid-cols-[1fr_4.5rem_6rem_auto] items-end gap-2">
              <div><label className="label">{i === 0 ? "Aprašymas" : <span className="sr-only">Aprašymas</span>}</label><input className="input" value={r.description} onChange={(e) => set(i, "description", e.target.value)} placeholder="pvz. Emblema „BMW“ juoda" /></div>
              <div><label className="label">{i === 0 ? "Kiekis" : <span className="sr-only">Kiekis</span>}</label><input className="input" inputMode="decimal" value={r.qty} onChange={(e) => set(i, "qty", e.target.value)} /></div>
              <div><label className="label">{i === 0 ? "Kaina €" : <span className="sr-only">Kaina</span>}</label><input className="input" inputMode="decimal" value={r.unit_price} onChange={(e) => set(i, "unit_price", e.target.value)} /></div>
              <button type="button" aria-label="Pašalinti" className="btn mb-px px-3" onClick={() => setRows((x) => (x.length > 1 ? x.filter((_, j) => j !== i) : [emptyItem()]))}>✕</button>
            </div>
          ))}
        </div>
        <button type="button" className="btn btn-sm" onClick={() => setRows((r) => [...r, emptyItem()])}>+ Kita pozicija (įvesti ranka)</button>
        <p className="text-right text-lg">Iš viso: <strong className="text-brand">{eur(total)}</strong></p>
      </section>

      {/* 3. DETALĖS */}
      <section className="card space-y-3">
        <h2 className="font-bold">3. Detalės</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div><label className="label">Markė</label><input name="car_make" className="input" defaultValue={order?.car_make ?? ""} /></div>
          <div><label className="label">Modelis</label><input name="car_model" className="input" defaultValue={order?.car_model ?? ""} /></div>
          <div><label className="label">Metai</label><input name="car_year" inputMode="numeric" className="input" defaultValue={order?.car_year ?? ""} /></div>
          <div><label className="label">VIN (nebūtina)</label><input name="car_vin" className="input uppercase" defaultValue={order?.car_vin ?? ""} /></div>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div><label className="label">Pristatymas</label>
            <select name="delivery_type" className="input" value={delivery} onChange={(e) => setDelivery(e.target.value as DeliveryType)}>
              <option value="pickup">Atsiėmimas vietoje</option><option value="omniva">Omniva paštomatas</option><option value="dpd">DPD paštomatas</option>
            </select></div>
          {delivery !== "pickup" && (<>
            <div><label className="label">Paštomato adresas</label><input name="delivery_address" className="input" defaultValue={order?.delivery_address ?? ""} placeholder="pvz. Maxima, Taikos pr. 61" /></div>
            <div><label className="label">Siuntimo kaina €</label><input name="shipping_price" className="input" inputMode="decimal" value={shipping} onChange={(e) => setShipping(e.target.value)} /></div>
          </>)}
          <div><label className="label">Apmokėjimas</label>
            <select name="payment_status" className="input" value={payment} onChange={(e) => setPayment(e.target.value as PaymentStatus)}>
              <option value="unpaid">Neapmokėta</option><option value="partial">Dalinai apmokėta</option><option value="paid">Apmokėta</option>
            </select></div>
          {payment === "partial" && <div><label className="label">Sumokėta €</label><input name="amount_paid" className="input" inputMode="decimal" value={paid} onChange={(e) => setPaid(e.target.value)} /></div>}
        </div>
        <div><label className="label">Vidinės pastabos</label><textarea name="notes" rows={2} className="input" defaultValue={order?.notes ?? ""} /></div>
      </section>

      <div className="flex gap-2">
        <Link href={order ? `/orders/${order.id}` : "/orders"} className="btn flex-1">Atšaukti</Link>
        <button className="btn btn-red flex-[2]">{order ? "Išsaugoti" : "Sukurti užsakymą"}</button>
      </div>
    </form>
  );
}
