"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Pradžia", icon: "▦" },
  { href: "/orders", label: "Užsakymai", icon: "☰" },
  { href: "/clients", label: "Klientai", icon: "☺" },
  { href: "/services", label: "Paslaugos", icon: "▣" },
  { href: "/settings", label: "Nustatymai", icon: "⚙" },
];

export function Nav() {
  const path = usePathname();
  const active = (h: string) => (h === "/" ? path === "/" : path.startsWith(h));
  return (
    <>
      <nav className="hidden gap-1 md:flex">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} className={`rounded-lg px-3 py-1.5 text-sm font-medium ${active(l.href) ? "bg-brand text-white" : "text-zinc-300 hover:bg-zinc-900"}`}>{l.label}</Link>
        ))}
      </nav>
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-black pb-[env(safe-area-inset-bottom)] md:hidden">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} className={`flex flex-col items-center gap-0.5 py-2 text-[11px] ${active(l.href) ? "text-brand" : "text-zinc-400"}`}>
            <span className="text-lg leading-none">{l.icon}</span>{l.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
