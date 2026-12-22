"use client";
import { useState } from "react";
import { saveService, deleteService } from "@/app/actions";
import { browserClient } from "@/lib/supabase/browser";
import { ConfirmButton } from "./confirm-button";
import type { Service } from "@/lib/types";

/** Sumažina nuotrauką naršyklėje (maks. 1000 px), kad plytelės krautųsi greitai. */
async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1000 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas"); c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Nepavyko apdoroti nuotraukos"))), "image/jpeg", 0.85));
}

export function ServiceForm({ service, photoUrl, error }: { service?: Service; photoUrl?: string | null; error?: string }) {
  const [path, setPath] = useState("");
  const [preview, setPreview] = useState<string | null>(photoUrl ?? null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function onFile(f: File | undefined) {
    if (!f) return;
    setBusy(true); setErr(null);
    try {
      const blob = await shrink(f);
      const p = `services/${crypto.randomUUID()}.jpg`;
      const { error } = await browserClient().storage.from("order-photos").upload(p, blob, { contentType: "image/jpeg" });
      if (error) throw new Error(error.message);
      setPath(p); setPreview(URL.createObjectURL(blob));
    } catch (e) { setErr(e instanceof Error ? e.message : "Nepavyko įkelti"); }
    finally { setBusy(false); }
  }

  return (
    <>
      <form action={saveService} className="card space-y-3">
        {service && <input type="hidden" name="id" value={service.id} />}
        <input type="hidden" name="photo_path" value={path} />
        {(error || err) && <p className="rounded-lg border border-red-700 bg-red-950/40 p-3 text-sm text-red-300">{error || err}</p>}
        <div>
          <label className="label">Nuotrauka</label>
          <label className="flex aspect-[4/3] max-w-xs cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-dashed border-line bg-panel2 text-sm text-zinc-400">
            {preview ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={preview} alt="" className="h-full w-full object-cover" /> : busy ? "Keliama…" : "+ Pasirinkti nuotrauką"}
            <input type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          </label>
          {busy && <p className="mt-1 text-xs text-zinc-400">Keliama…</p>}
        </div>
        <div><label className="label">Pavadinimas</label><input name="name" required className="input" defaultValue={service?.name} placeholder="pvz. OEM etiketė (restauravimas)" /></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="label">Kaina €</label><input name="default_price" inputMode="decimal" className="input" defaultValue={service?.default_price ?? ""} /></div>
          <label className="flex items-end gap-2 pb-3"><input type="checkbox" name="active" defaultChecked={service?.active ?? true} className="h-5 w-5 accent-[#E00000]" /><span className="text-sm">Rodyti užsakymo formoje</span></label>
        </div>
        <div><label className="label">Aprašymas (nebūtina)</label><textarea name="description" rows={2} className="input" defaultValue={service?.description ?? ""} /></div>
        <button className="btn btn-red w-full" disabled={busy}>Išsaugoti</button>
      </form>
      {service && (
        <form action={deleteService} className="mt-3 text-right"><input type="hidden" name="id" value={service.id} />
          <ConfirmButton message="Ištrinti paslaugą? Esami užsakymai nepasikeis." className="text-xs text-zinc-600 hover:text-red-400">Ištrinti paslaugą</ConfirmButton></form>
      )}
    </>
  );
}
