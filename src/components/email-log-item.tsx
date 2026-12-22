"use client";
import { useState } from "react";
import { getLoggedEmailHtml } from "@/app/actions";
import { dateTimeLt } from "@/lib/format";

export function EmailLogItem({ id, subject, to, ok, error, at, attachment }: { id: string; subject: string; to: string; ok: boolean; error: string | null; at: string; attachment?: string | null }) {
  const [html, setHtml] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  return (
    <li className="rounded-lg border border-line bg-panel2 p-3 text-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0"><p className="truncate font-medium">{ok ? "✓" : "✗"} {subject}{attachment ? " 📎" : ""}</p><p className="text-xs text-zinc-400">{to} · {dateTimeLt(at)}</p>
          {!ok && <p className="text-xs text-red-400">{error}</p>}</div>
        <button className="btn btn-sm shrink-0" onClick={async () => { if (html === null) setHtml(await getLoggedEmailHtml(id)); setOpen(!open); }}>{open ? "Slėpti" : "Žiūrėti"}</button>
      </div>
      {open && html && <iframe title="Išsiųstas laiškas" sandbox="" srcDoc={html} className="mt-3 h-96 w-full rounded border border-line bg-white" />}
    </li>
  );
}
