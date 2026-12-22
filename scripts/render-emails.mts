import { writeFileSync } from "node:fs";
import { renderStatusEmail } from "../src/lib/email/templates";
const ctx: any = {
  order: { order_number: "AP-2026-014", car_make: "Audi", car_model: "RS3", car_year: 2021, delivery_type: "omniva", delivery_address: "Maxima, Taikos pr. 61, Klaipėda", shipping_price: 3.49, total: 53.49 },
  items: [{ description: "Emblema „RS“ juoda, 3D", qty: 2, unit_price: 18 }, { description: "Lipdukų komplektas", qty: 1, unit_price: 14 }],
  client: { name: "Jonas Jonaitis" },
  settings: { company_name: "AUTAPLATE", address: "Klaipėda, Lietuva", phone: "+370 600 00000", email: "info@autaplate.com", website: "autaplate.com", pickup_address: "Klaipėda, Example g. 1", pickup_hours: "I–V 9:00–17:00" },
  tracking: "CC123456789EE", appUrl: "http://localhost:8765",
};
for (const s of ["paid", "ready", "done"] as const) writeFileSync(`${process.argv[2]}/mail-${s}.html`, renderStatusEmail(s, ctx)!.html);
