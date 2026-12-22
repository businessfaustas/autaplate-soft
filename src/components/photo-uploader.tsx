"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { browserClient } from "@/lib/supabase/browser";
import { registerPhoto } from "@/app/actions";

export function PhotoUploader({ orderId }: { orderId: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true); setErr(null);
    try {
      const sb = browserClient();
      for (const f of Array.from(files)) {
        if (f.size > 15 * 1024 * 1024) throw new Error(`${f.name}: failas per didelis (maks. 15 MB)`);
        const ext = (f.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
        const path = `${orderId}/${crypto.randomUUID()}.${ext}`;
        const { error } = await sb.storage.from("order-photos").upload(path, f, { contentType: f.type || "image/jpeg" });
        if (error) throw new Error(error.message);
        await registerPhoto(orderId, path);
      }
      router.refresh();
    } catch (e) { setErr(e instanceof Error ? e.message : "Nepavyko įkelti"); }
    finally { setBusy(false); if (ref.current) ref.current.value = ""; }
  }
  return (
    <div>
      <input ref={ref} type="file" accept="image/*" multiple className="hidden" onChange={(e) => onFiles(e.target.files)} />
      <button type="button" className="btn btn-sm" disabled={busy} onClick={() => ref.current?.click()}>{busy ? "Keliama…" : "+ Įkelti nuotraukas"}</button>
      {err && <p className="mt-2 text-sm text-red-400">{err}</p>}
    </div>
  );
}
