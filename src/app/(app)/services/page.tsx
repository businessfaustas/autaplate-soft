import Link from "next/link";
import { getServices } from "@/lib/data";
import { eur } from "@/lib/format";

export default async function ServicesPage() {
  const services = await getServices(true);
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-bold">Paslaugos</h1><Link href="/services/new" className="btn btn-red">+ Nauja</Link></div>
      <p className="text-sm text-zinc-400">Paslaugos rodomos kaip nuotraukų plytelės naujo užsakymo formoje. Vienas paspaudimas prideda poziciją su kaina.</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {services.map((s) => (
          <Link key={s.id} href={`/services/${s.id}`} className={`overflow-hidden rounded-xl border border-line bg-panel transition hover:border-brand ${s.active ? "" : "opacity-50"}`}>
            <div className="aspect-[4/3] bg-black">{s.photoUrl ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={s.photoUrl} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-3xl text-zinc-700">▣</div>}</div>
            <div className="p-2.5"><p className="text-sm font-semibold">{s.name}</p><p className="text-xs text-brand">{eur(s.default_price)}{s.active ? "" : " · paslėpta"}</p></div>
          </Link>
        ))}
      </div>
      {!services.length && <p className="card text-center text-zinc-500">Paslaugų dar nėra. Spauskite „+ Nauja“.</p>}
    </div>
  );
}
