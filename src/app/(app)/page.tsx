import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { OrderCard, type OrderWithClient } from "@/components/order-card";
import { STATUS_FLOW, STATUS_GROUP_LABEL, STATUS_COLORS, WAITING_DAYS, isStale } from "@/lib/status";
import { eur } from "@/lib/format";

export default async function Dashboard() {
  const supabase = await createClient();
  const { data } = await supabase.from("orders").select("*, client:clients(id,name,email)").order("status_changed_at", { ascending: true }).limit(1000);
  const orders = (data ?? []) as unknown as OrderWithClient[];
  const active = orders.filter((o) => o.status !== "done");
  const byStatus = (s: string) => orders.filter((o) => o.status === s);
  const unpaid = active.filter((o) => o.payment_status !== "paid");
  const stale = active.filter((o) => isStale(o));
  const owed = unpaid.reduce((a, o) => a + Number(o.total) - Number(o.amount_paid), 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Pradžia</h1>
        <Link href="/orders/new" className="btn btn-red">+ Naujas užsakymas</Link>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {STATUS_FLOW.map((s) => (
          <Link key={s} href={`/orders?status=${s}`} className="card !p-3 transition hover:border-brand">
            <p className="text-xs text-zinc-400">{STATUS_GROUP_LABEL[s]}</p>
            <p className="text-3xl font-extrabold">{byStatus(s).length}</p>
            <span className={`badge ${STATUS_COLORS[s]}`}>&nbsp;</span>
          </Link>
        ))}
      </div>

      {(unpaid.length > 0 || stale.length > 0) && (
        <section className="grid gap-4 lg:grid-cols-2">
          <div>
            <h2 className="mb-2 flex items-baseline justify-between text-sm font-bold uppercase tracking-wide text-red-400">
              <span>Neapmokėti ({unpaid.length})</span><span className="text-xs font-normal normal-case text-zinc-400">skola {eur(owed)}</span></h2>
            <div className="space-y-2">{unpaid.length ? unpaid.map((o) => <OrderCard key={o.id} o={o} showStatus />) : <p className="text-sm text-zinc-500">Nėra.</p>}</div>
          </div>
          <div>
            <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-amber-400">Laukia ilgiau nei {WAITING_DAYS} d. ({stale.length})</h2>
            <div className="space-y-2">{stale.length ? stale.map((o) => <OrderCard key={o.id} o={o} showStatus />) : <p className="text-sm text-zinc-500">Nėra.</p>}</div>
          </div>
        </section>
      )}

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {STATUS_FLOW.filter((s) => s !== "done").map((s) => (
          <div key={s}>
            <h2 className="mb-2 flex items-center justify-between text-sm font-bold uppercase tracking-wide text-zinc-300">
              <span>{STATUS_GROUP_LABEL[s]}</span><span className="text-zinc-500">{byStatus(s).length}</span></h2>
            <div className="space-y-2">
              {byStatus(s).length ? byStatus(s).map((o) => <OrderCard key={o.id} o={o} />) : <p className="rounded-xl border border-dashed border-line p-4 text-center text-sm text-zinc-600">Tuščia</p>}
            </div>
          </div>
        ))}
      </section>

      <section>
        <h2 className="mb-2 flex items-center justify-between text-sm font-bold uppercase tracking-wide text-zinc-300"><span>Neseniai baigti</span><Link href="/orders?status=done" className="text-xs normal-case text-brand">Visi →</Link></h2>
        <div className="grid gap-2 md:grid-cols-2">{byStatus("done").slice(-6).reverse().map((o) => <OrderCard key={o.id} o={o} />)}</div>
      </section>
    </div>
  );
}
