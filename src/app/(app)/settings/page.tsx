import { getSettings } from "@/lib/data";
import { saveSettings } from "@/app/actions";

const F = ({ n, l, v, span }: { n: string; l: string; v: string | number; span?: boolean }) => (
  <div className={span ? "sm:col-span-2" : ""}><label className="label">{l}</label><input name={n} className="input" defaultValue={v} /></div>
);

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const { saved } = await searchParams;
  const s = await getSettings();
  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold">Nustatymai</h1>
      <p className="text-sm text-zinc-400">Šie duomenys naudojami sąskaitose faktūrose ir el. laiškuose.</p>
      {saved && <p className="rounded-lg border border-emerald-700 bg-emerald-950/40 p-3 text-sm text-emerald-300">Išsaugota.</p>}
      <form action={saveSettings} className="card grid gap-3 sm:grid-cols-2">
        <F n="company_name" l="Įmonės pavadinimas" v={s.company_name} />
        <F n="contact_name" l="Kontaktinis asmuo (sąskaitoje po pavadinimu)" v={s.contact_name} />
        <F n="company_code" l="Įmonės / veiklos kodas" v={s.company_code} />
        <F n="vat_code" l="PVM mokėtojo kodas" v={s.vat_code} />
        <F n="vat_rate" l="PVM tarifas % (0 – nemokėtojas)" v={s.vat_rate} />
        <F n="address" l="Adresas" v={s.address} span />
        <F n="phone" l="Telefonas" v={s.phone} />
        <F n="email" l="El. paštas" v={s.email} />
        <F n="website" l="Svetainė" v={s.website} />
        <F n="bank_name" l="Bankas" v={s.bank_name} />
        <F n="iban" l="IBAN" v={s.iban} span />
        <F n="beneficiary" l="Mokėjimo gavėjas (jei kitoks nei pavadinimas)" v={s.beneficiary} span />
        <F n="swift" l="SWIFT / BIC" v={s.swift} />
        <F n="pickup_address" l="Atsiėmimo adresas (laiškuose)" v={s.pickup_address} span />
        <F n="pickup_hours" l="Atsiėmimo laikas (laiškuose)" v={s.pickup_hours} span />
        <F n="invoice_note" l="Sąskaitos pastabos (LT)" v={s.invoice_note} span />
        <F n="invoice_note_en" l="Sąskaitos pastabos (EN)" v={s.invoice_note_en} span />
        <button className="btn btn-red sm:col-span-2">Išsaugoti</button>
      </form>
    </div>
  );
}
