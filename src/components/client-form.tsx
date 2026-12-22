import { saveClient, deleteClient } from "@/app/actions";
import { ConfirmButton } from "./confirm-button";
import type { Client } from "@/lib/types";

export function ClientForm({ client, next, error }: { client?: Client; next?: string; error?: string }) {
  return (
    <>
      <form action={saveClient} className="card space-y-3">
        {client && <input type="hidden" name="id" value={client.id} />}
        {next && <input type="hidden" name="next" value={next} />}
        {error && <p className="rounded-lg border border-red-700 bg-red-950/40 p-3 text-sm text-red-300">{error}</p>}
        <div><label className="label">Vardas / įmonė</label><input name="name" required className="input" defaultValue={client?.name} /></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="label">El. paštas</label><input name="email" type="email" className="input" defaultValue={client?.email ?? ""} /></div>
          <div><label className="label">Telefonas</label><input name="phone" type="tel" className="input" defaultValue={client?.phone ?? ""} /></div>
        </div>
        <div><label className="label">Adresas (sąskaitai)</label><textarea name="address" rows={3} className="input" placeholder={"Gatvė, nr.\nPašto kodas, miestas\nŠalis"} defaultValue={client?.address ?? ""} /></div>
        <div><label className="label">Pastabos</label><textarea name="notes" rows={3} className="input" defaultValue={client?.notes ?? ""} /></div>
        <button className="btn btn-red w-full">Išsaugoti</button>
      </form>
      {client && (
        <form action={deleteClient} className="mt-3 text-right"><input type="hidden" name="id" value={client.id} />
          <ConfirmButton message="Ištrinti klientą?" className="text-xs text-zinc-600 hover:text-red-400">Ištrinti klientą</ConfirmButton></form>
      )}
    </>
  );
}
