export const eur = (n: number | string | null | undefined) =>
  new Intl.NumberFormat("lt-LT", { style: "currency", currency: "EUR" }).format(Number(n ?? 0));
export const dateLt = (iso: string | null | undefined) =>
  iso ? new Intl.DateTimeFormat("lt-LT", { timeZone: "Europe/Vilnius", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso)) : "";
export const dateTimeLt = (iso: string | null | undefined) =>
  iso ? new Intl.DateTimeFormat("lt-LT", { timeZone: "Europe/Vilnius", dateStyle: "short", timeStyle: "short" }).format(new Date(iso)) : "";
export const num = (v: FormDataEntryValue | null | undefined, d = 0) => {
  const n = parseFloat(String(v ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : d;
};
export const carLabel = (o: { car_make: string | null; car_model: string | null; car_year: number | null }) =>
  [o.car_make, o.car_model, o.car_year].filter(Boolean).join(" ");
