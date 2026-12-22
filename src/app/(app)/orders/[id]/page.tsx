import Link from "next/link";
import { notFound } from "next/navigation";
import { getOrderExtras, getOrderFull } from "@/lib/data";
import { StatusControl } from "@/components/status-control";
import { PaymentBadge } from "@/components/order-card";
import { ConfirmButton } from "@/components/confirm-button";
import { SendInvoiceButton } from "@/components/send-invoice-button";
import { PhotoUploader } from "@/components/photo-uploader";
import { EmailLogItem } from "@/components/email-log-item";
import { deleteOrder, deletePhoto, setPayment } from "@/app/actions";
import { DELIVERY_LABEL, STATUS_COLORS, statusLabel, isStale, daysSince } from "@/lib/status";
import { carLabel, dateTimeLt, eur } from "@/lib/format";

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const order = await getOrderFull(id);
  if (!order) notFound();
  const { photos, emails, history } = await getOrderExtras(id);
  const due = Number(order.total) - Number(order.amount_paid);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/orders" className="text-xs text-zinc-400">← Užsakymai</Link>
          <h1 className="text-2xl font-bold">{order.order_number}</h1>
          <p className="text-sm text-zinc-400">Sukurta {dateTimeLt(order.created_at)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`/orders/${order.id}/invoice`} target="_blank" className="btn">📄 Sąskaita LT</a>
          <a href={`/orders/${order.id}/invoice?lang=en`} target="_blank" className="btn">📄 Invoice EN</a>
          <SendInvoiceButton orderId={order.id} orderNumber={order.order_number} clientEmail={order.client.email} />
          <Link href={`/orders/${order.id}/edit`} className="btn">Redaguoti</Link>
        </div>
      </div>

      <section className="card space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`badge text-sm ${STATUS_COLORS[order.status]}`}>{statusLabel(order.status, order.delivery_type)}</span>
          <PaymentBadge o={order} />
          {isStale(order) && <span className="badge bg-amber-500 text-black">⏱ Laukia {daysSince(order.status_changed_at)} d.</span>}
          <span className="text-xs text-zinc-500">nuo {dateTimeLt(order.status_changed_at)}</span>
        </div>
        <StatusControl variant="all" order={{ id: order.id, order_number: order.order_number, status: order.status, delivery_type: order.delivery_type, payment_status: order.payment_status, tracking_number: order.tracking_number, clientEmail: order.client.email }} />
      </section>

      <div className="grid gap-5 md:grid-cols-2">
        <section className="card space-y-1">
          <h2 className="mb-2 font-bold">Klientas</h2>
          <Link href={`/clients/${order.client.id}`} className="text-lg font-semibold text-brand">{order.client.name}</Link>
          {order.client.email && <p className="text-sm"><a href={`mailto:${order.client.email}`}>{order.client.email}</a></p>}
          {order.client.phone && <p className="text-sm"><a href={`tel:${order.client.phone}`}>{order.client.phone}</a></p>}
        </section>
        <section className="card space-y-1 text-sm">
          <h2 className="mb-2 font-bold">Automobilis ir pristatymas</h2>
          <p>{carLabel(order) || <span className="text-zinc-500">Automobilis nenurodytas</span>}</p>
          {order.car_vin && <p className="text-zinc-400">VIN: {order.car_vin}</p>}
          <p className="pt-2">{DELIVERY_LABEL[order.delivery_type]}</p>
          {order.delivery_address && <p className="text-zinc-400">{order.delivery_address}</p>}
          {order.tracking_number && <p className="text-zinc-400">Sekimo nr.: {order.tracking_number}</p>}
        </section>
      </div>

      <section className="card">
        <h2 className="mb-3 font-bold">Pozicijos</h2>
        <table className="w-full text-sm">
          <tbody>
            {order.items.map((i) => (
              <tr key={i.id} className="border-b border-line"><td className="py-2 pr-2">{i.description}</td><td className="whitespace-nowrap py-2 text-right text-zinc-400">{Number(i.qty)} × {eur(i.unit_price)}</td><td className="whitespace-nowrap py-2 pl-3 text-right">{eur(Number(i.qty) * Number(i.unit_price))}</td></tr>
            ))}
            {Number(order.shipping_price) > 0 && <tr className="border-b border-line"><td className="py-2" colSpan={2}>Pristatymas</td><td className="py-2 pl-3 text-right">{eur(order.shipping_price)}</td></tr>}
          </tbody>
          <tfoot>
            <tr><td className="pt-3 font-bold" colSpan={2}>Iš viso</td><td className="pt-3 text-right text-lg font-extrabold text-brand">{eur(order.total)}</td></tr>
            <tr><td className="text-zinc-400" colSpan={2}>Sumokėta</td><td className="text-right">{eur(order.amount_paid)}</td></tr>
            {due > 0.004 && <tr><td className="text-red-400" colSpan={2}>Liko mokėti</td><td className="text-right text-red-400">{eur(due)}</td></tr>}
          </tfoot>
        </table>
        <form action={setPayment} className="mt-4 flex flex-wrap items-center gap-2">
          <input type="hidden" name="id" value={order.id} />
          <button name="mode" value="paid" className="btn btn-sm" disabled={order.payment_status === "paid"}>Pažymėti apmokėtą</button>
          <button name="mode" value="unpaid" className="btn btn-sm" disabled={order.payment_status === "unpaid"}>Pažymėti neapmokėtą</button>
          <input name="amount" inputMode="decimal" placeholder="Sumokėta €" className="input !w-28 !py-1.5 text-sm" />
          <button name="mode" value="partial" className="btn btn-sm">Išsaugoti sumą</button>
        </form>
      </section>

      {order.notes && <section className="card"><h2 className="mb-1 font-bold">Vidinės pastabos</h2><p className="whitespace-pre-wrap text-sm text-zinc-300">{order.notes}</p></section>}

      <section className="card space-y-3">
        <div className="flex items-center justify-between"><h2 className="font-bold">Nuotraukos ({photos.length})</h2><PhotoUploader orderId={order.id} /></div>
        {photos.length > 0 && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {photos.map((p) => (
              <div key={p.id} className="group relative aspect-square overflow-hidden rounded-lg border border-line">
                <a href={p.url} target="_blank">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={p.url} alt="" className="h-full w-full object-cover" /></a>
                <form action={deletePhoto} className="absolute right-1 top-1"><input type="hidden" name="id" value={p.id} /><input type="hidden" name="order_id" value={order.id} /><button className="rounded bg-black/70 px-2 py-1 text-xs text-white" aria-label="Ištrinti">✕</button></form>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card space-y-3">
        <h2 className="font-bold">Išsiųsti laiškai ({emails.length})</h2>
        {emails.length ? <ul className="space-y-2">{emails.map((e) => <EmailLogItem key={e.id} id={e.id} subject={e.subject} to={e.to_email} ok={e.success} error={e.error} at={e.sent_at} attachment={e.attachment_name} />)}</ul> : <p className="text-sm text-zinc-500">Laiškų dar nesiųsta.</p>}
      </section>

      <section className="card">
        <h2 className="mb-2 font-bold">Statusų istorija</h2>
        <ul className="space-y-1 text-sm text-zinc-400">
          {history.map((h) => <li key={h.id}>{dateTimeLt(h.changed_at)} — {statusLabel(h.to_status as never, order.delivery_type)}</li>)}
        </ul>
      </section>

      <form action={deleteOrder} className="pt-4 text-right"><input type="hidden" name="id" value={order.id} />
        <ConfirmButton message="Ištrinti šį užsakymą visam laikui?" className="text-xs text-zinc-600 hover:text-red-400">Ištrinti užsakymą</ConfirmButton></form>
    </div>
  );
}
