import Link from "next/link";
import { StatusControl } from "./status-control";
import { PAYMENT_LABEL, STATUS_COLORS, daysSince, isStale, statusLabel } from "@/lib/status";
import { carLabel, eur } from "@/lib/format";
import type { Client, Order } from "@/lib/types";

export type OrderWithClient = Order & { client: Pick<Client, "id" | "name" | "email"> };

export function PaymentBadge({ o }: { o: Pick<Order, "payment_status" | "amount_paid" | "total"> }) {
  const cls = o.payment_status === "paid" ? "bg-emerald-950 text-emerald-300" : o.payment_status === "partial" ? "bg-amber-950 text-amber-300" : "bg-red-950 text-red-300";
  return <span className={`badge ${cls}`}>{PAYMENT_LABEL[o.payment_status]}{o.payment_status === "partial" ? ` ${eur(o.amount_paid)}` : ""}</span>;
}

export function OrderCard({ o, showStatus = false }: { o: OrderWithClient; showStatus?: boolean }) {
  const unpaid = o.payment_status !== "paid";
  const stale = isStale(o);
  const days = daysSince(o.status_changed_at);
  return (
    <div className={`card flex items-center gap-3 !p-3 ${unpaid && o.status !== "done" ? "border-red-700/70 bg-red-950/20" : ""}`}>
      <Link href={`/orders/${o.id}`} className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold">{o.order_number}</span>
          {showStatus && <span className={`badge ${STATUS_COLORS[o.status]}`}>{statusLabel(o.status, o.delivery_type)}</span>}
          <PaymentBadge o={o} />
          {stale && <span className="badge bg-amber-500 text-black">⏱ {days} d.</span>}
        </div>
        <p className="truncate text-sm text-zinc-300">{o.client.name}{carLabel(o) ? <span className="text-zinc-500"> · {carLabel(o)}</span> : null}</p>
        <p className="text-xs text-zinc-500">{eur(o.total)}</p>
      </Link>
      <StatusControl variant="next" order={{ id: o.id, order_number: o.order_number, status: o.status, delivery_type: o.delivery_type, payment_status: o.payment_status, tracking_number: o.tracking_number, clientEmail: o.client.email }} />
    </div>
  );
}
