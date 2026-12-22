"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { previewInvoiceEmail, sendInvoiceEmail } from "@/app/actions";

export function SendInvoiceButton({ orderId, orderNumber, clientEmail }: { orderId: string; orderNumber: string; clientEmail: string | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState<"lt" | "en">("lt");
  const [prev, setPrev] = useState<{ subject: string; html: string } | null>(null);
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    previewInvoiceEmail(orderId, lang).then((r) => setPrev("subject" in r ? r : null));
  }, [open, orderId, lang]);

  const send = () => start(async () => {
    const r = await sendInvoiceEmail(orderId, lang);
    if (r.ok) { setMsg({ ok: true, text: "Sąskaita išsiųsta." }); router.refresh(); setTimeout(() => { setOpen(false); setMsg(null); }, 1200); }
    else setMsg({ ok: false, text: r.error });
  });

  return (
    <>
      <button className="btn" onClick={() => { setMsg(null); setOpen(true); }}>✉ Siųsti sąskaitą</button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center sm:p-4" onClick={() => setOpen(false)}>
          <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-line bg-panel sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="border-b border-line p-4"><p className="text-xs text-zinc-400">{orderNumber}</p><h2 className="text-lg font-bold">Siųsti sąskaitą klientui</h2></div>
            <div className="space-y-4 overflow-y-auto p-4">
              {!clientEmail && <p className="rounded-lg border border-red-700 bg-red-950/40 p-3 text-sm text-red-300">Klientas neturi el. pašto adreso. Pridėkite jį kliento kortelėje.</p>}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-panel2 p-3">
                <div><p className="text-sm font-semibold">Gavėjas</p><p className="text-xs text-zinc-400">{clientEmail ?? "—"}</p></div>
                <select className="input !w-auto !py-1.5 text-sm" value={lang} onChange={(e) => setLang(e.target.value as "lt" | "en")}><option value="lt">Lietuvių</option><option value="en">English</option></select>
              </div>
              {prev && (<div><p className="mb-1 text-sm"><span className="text-zinc-400">Tema:</span> {prev.subject}</p><p className="mb-2 text-sm text-zinc-400">📎 Prisegama: {orderNumber}.pdf (<a className="text-brand" target="_blank" href={`/orders/${orderId}/invoice${lang === "en" ? "?lang=en" : ""}`}>peržiūrėti PDF</a>)</p>
                <iframe title="Laiško peržiūra" sandbox="" srcDoc={prev.html} className="h-[380px] w-full rounded-lg border border-line bg-white" /></div>)}
              {msg && <p className={`text-sm ${msg.ok ? "text-emerald-400" : "text-red-400"}`}>{msg.text}</p>}
            </div>
            <div className="flex gap-2 border-t border-line p-4">
              <button className="btn flex-1" onClick={() => setOpen(false)} disabled={busy}>Atšaukti</button>
              <button className="btn btn-red flex-[2]" onClick={send} disabled={busy || !clientEmail}>{busy ? "Siunčiama…" : "Išsiųsti sąskaitą"}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
