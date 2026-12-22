import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { OrderCard, type OrderWithClient } from "@/components/order-card";
import { STATUS_FLOW, STATUS_GROUP_LABEL } from "@/lib/status";
import { carLabel } from "@/lib/format";

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; pay?: string }> }) {
  const { q = "", status = "", pay = "" } = await searchParams;
  const supabase = await createClient();
  let query = supabase.from("orders").select("*, client:clients(id,name,email)").order("created_at", { ascending: false }).limit(500);
  if (STATUS_FLOW.includes(status as never)) query = query.eq("status", status);
  if (pay === "unpaid") query = query.neq("payment_status", "paid");
  const { data } = await query;
  const needle = q.trim().toLowerCase();
  const orders = ((data ?? []) as unknown as OrderWithClient[]).filter((o) =>
    !needle || [o.order_number, o.client.name, carLabel(o), o.car_vin ?? ""].some((v) => v.toLowerCase().includes(needle)));

  const chip = (label: string, href: string, on: boolean) => (
    <Link key={label} href={href} className={`whitespace-nowrap rounded-full border px-3 py-1 text-sm ${on ? "border-brand bg-brand text-white" : "border-line text-zinc-300"}`}>{label}</Link>
  );
  const qs = (p: Record<string, string>) => { const u = new URLSearchParams({ ...(q && { q }), ...p }); const s = u.toString(); return `/orders${s ? `?${s}` : ""}`; };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-bold">Užsakymai</h1><Link href="/orders/new" className="btn btn-red">+ Naujas</Link></div>
      <form className="flex gap-2">
        <input name="q" defaultValue={q} placeholder="Ieškoti: nr., klientas, automobilis, VIN…" className="input" />
        {status && <input type="hidden" name="status" value={status} />}
        {pay && <input type="hidden" name="pay" value={pay} />}
        <button className="btn">Ieškoti</button>
      </form>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {chip("Visi", qs({}), !status && !pay)}
        {STATUS_FLOW.map((s) => chip(STATUS_GROUP_LABEL[s], qs({ status: s }), status === s))}
        {chip("Neapmokėti", qs({ pay: "unpaid" }), pay === "unpaid")}
      </div>
      <div className="space-y-2">
        {orders.length ? orders.map((o) => <OrderCard key={o.id} o={o} showStatus />) : <p className="card text-center text-zinc-500">Užsakymų nerasta.</p>}
      </div>
    </div>
  );
}
