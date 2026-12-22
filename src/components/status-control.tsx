"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { changeStatus, previewStatusEmail, type PreviewResult } from "@/app/actions";
type InvLang = "lt" | "en";
import { STATUS_FLOW, nextStatus, statusHasEmail, statusLabel, STATUS_COLORS } from "@/lib/status";
import type { DeliveryType, OrderStatus, PaymentStatus } from "@/lib/types";

export type StatusOrder = {
  id: string; order_number: string; status: OrderStatus; delivery_type: DeliveryType; payment_status: PaymentStatus; tracking_number: string | null; clientEmail: string | null;
};

/**
 * variant="next"  – viena mygtukas „→ Kitas statusas“ (sąrašui ir kortelėms)
 * variant="all"   – visi statusai kaip mygtukai (užsakymo puslapis)
 */
export function StatusControl({ order, variant = "next" }: { order: StatusOrder; variant?: "next" | "all" }) {
  const router = useRouter();
  const [target, setTarget] = useState<OrderStatus | null>(null);
  const [pending, start] = useTransition();
  const [toast, setToast] = useState<string | null>(null);

  const go = (to: OrderStatus) => {
    if (statusHasEmail(to, order.delivery_type)) { setTarget(to); return; }
    start(async () => {
      const r = await changeStatus(order.id, to, { sendEmail: false });
      if (!r.ok) setToast(r.error); else router.refresh();
    });
  };

  const nxt = nextStatus(order.status);
  return (
    <>
      {variant === "next" ? (
        nxt ? (
          <button disabled={pending} onClick={(e) => { e.preventDefault(); e.stopPropagation(); go(nxt); }} className="btn btn-red btn-sm whitespace-nowrap">
            {pending ? "…" : `→ ${statusLabel(nxt, order.delivery_type)}`}
          </button>
        ) : null
      ) : (
        <div className="flex flex-wrap gap-2">
          {STATUS_FLOW.map((s) => {
            const cur = s === order.status;
            return (
              <button key={s} disabled={pending || cur} onClick={() => go(s)}
                className={`btn ${cur ? "cursor-default opacity-100 " + STATUS_COLORS[s] : s === nxt ? "btn-red" : ""}`}>
                {cur ? "● " : ""}{statusLabel(s, order.delivery_type)}
              </button>
            );
          })}
        </div>
      )}
      {toast && <p className="mt-2 text-sm text-red-400">{toast}</p>}
      {target && <ConfirmModal order={order} to={target} onClose={() => setTarget(null)} onDone={(msg) => { setTarget(null); if (msg) setToast(msg); router.refresh(); }} />}
    </>
  );
}

function ConfirmModal({ order, to, onClose, onDone }: { order: StatusOrder; to: OrderStatus; onClose: () => void; onDone: (msg?: string) => void }) {
  const forward = STATUS_FLOW.indexOf(to) > STATUS_FLOW.indexOf(order.status);
  const hasAddr = !!order.clientEmail;
  const [send, setSend] = useState(forward && hasAddr);
  const [tracking, setTracking] = useState(order.tracking_number ?? "");
  const [attach, setAttach] = useState(to === "paid");
  const [invLang, setInvLang] = useState<InvLang>("lt");
  const [markPaid, setMarkPaid] = useState(to === "paid" && order.payment_status !== "paid");
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [busy, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { previewStatusEmail(order.id, to, tracking, attach ? invLang : null).then(setPreview).catch(() => setPreview({ none: true, reason: "Nepavyko sukurti peržiūros" })); }, 250);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [order.id, to, tracking, attach, invLang]);

  const confirm = () => start(async () => {
    const r = await changeStatus(order.id, to, { sendEmail: send, tracking, markPaid, attachInvoice: send && attach ? invLang : null });
    if (!r.ok) { setErr(r.error); return; }
    onDone(r.email === "failed" ? `Statusas pakeistas, bet laiško išsiųsti nepavyko: ${r.error}` : undefined);
  });

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-line bg-panel sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="border-b border-line p-4">
          <p className="text-xs text-zinc-400">{order.order_number}</p>
          <h2 className="text-lg font-bold">Keisti statusą: <span className="text-brand">{statusLabel(order.status, order.delivery_type)} → {statusLabel(to, order.delivery_type)}</span></h2>
        </div>
        <div className="space-y-4 overflow-y-auto p-4">
          {to === "paid" && order.payment_status !== "paid" && (
            <label className="flex items-center gap-3"><input type="checkbox" className="h-5 w-5 accent-[#E00000]" checked={markPaid} onChange={(e) => setMarkPaid(e.target.checked)} /><span className="text-sm">Pažymėti, kad užsakymas apmokėtas pilnai</span></label>
          )}
          {to === "done" && order.delivery_type !== "pickup" && (
            <div><label className="label">Siuntos sekimo numeris (nebūtina)</label><input className="input" value={tracking} onChange={(e) => setTracking(e.target.value)} placeholder="pvz. CC123456789EE" /></div>
          )}
          <label className={`flex items-center justify-between gap-3 rounded-lg border border-line bg-panel2 p-3 ${hasAddr ? "" : "opacity-60"}`}>
            <span><span className="block text-sm font-semibold">Siųsti laišką klientui</span>
              <span className="block text-xs text-zinc-400">{hasAddr ? order.clientEmail : "Klientas neturi el. pašto adreso"}</span></span>
            <input type="checkbox" disabled={!hasAddr} checked={send} onChange={(e) => setSend(e.target.checked)} className="h-6 w-11 shrink-0 cursor-pointer accent-[#E00000]" />
          </label>
          {statusHasEmail(to, order.delivery_type) && (
            <div className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-panel2 p-3 ${send ? "" : "opacity-50"}`}>
              <label className="flex items-center gap-3"><input type="checkbox" className="h-5 w-5 accent-[#E00000]" checked={attach} disabled={!send} onChange={(e) => setAttach(e.target.checked)} /><span className="text-sm font-semibold">📎 Pridėti sąskaitą (PDF)</span></label>
              {attach && <select className="input !w-auto !py-1.5 text-sm" value={invLang} onChange={(e) => setInvLang(e.target.value as InvLang)}><option value="lt">Lietuvių</option><option value="en">English</option></select>}
            </div>
          )}
          {preview && "subject" in preview && (
            <div className={send ? "" : "opacity-40"}>
              <p className="label">Laiško peržiūra</p>
              <p className="mb-1 text-sm"><span className="text-zinc-400">Tema:</span> {preview.subject}</p>
              {attach && <p className="mb-2 text-sm text-zinc-400">📎 Prisegama: {order.order_number}.pdf</p>}
              <iframe title="Laiško peržiūra" sandbox="" srcDoc={preview.html} className="h-[420px] w-full rounded-lg border border-line bg-white" />
            </div>
          )}
          {preview && "none" in preview && <p className="text-sm text-zinc-400">{preview.reason}</p>}
          {!preview && <p className="text-sm text-zinc-500">Kraunama peržiūra…</p>}
          {err && <p className="text-sm text-red-400">{err}</p>}
        </div>
        <div className="flex gap-2 border-t border-line p-4">
          <button className="btn flex-1" onClick={onClose} disabled={busy}>Atšaukti</button>
          <button className="btn btn-red flex-[2]" onClick={confirm} disabled={busy}>{busy ? "Vykdoma…" : send ? "Pakeisti ir išsiųsti laišką" : "Pakeisti be laiško"}</button>
        </div>
      </div>
    </div>
  );
}
