import { writeFileSync } from "node:fs";
import { generateInvoicePdf } from "../src/lib/pdf/invoice";
const out = process.argv[2] ?? "invoice.pdf";
const many = process.argv[3] === "many"; const lang = (process.argv[4] ?? "lt") as "lt" | "en";
const items = Array.from({ length: many ? 24 : 3 }, (_, i) => ({ id: String(i), order_id: "o", position: i, description: i === 0 ? "Automobilio emblema „BMW“ 3D, juodas blizgus apdailos plastikas su lipniu pagrindu – ąčęėįšųūž ĄČĘĖĮŠŲŪŽ" : `Lipdukas ${i}`, qty: i + 1, unit_price: 12.5 + i }));
const pdf = await generateInvoicePdf({
  order: { id: "o", order_number: "AP-2026-001", client_id: "c", status: "paid", status_changed_at: "", car_make: "BMW", car_model: "320d", car_year: 2018, car_vin: "WBA8E11030K123456", delivery_type: "omniva", delivery_address: "Maxima, Taikos pr. 61", tracking_number: null, shipping_price: 3.49, total: items.reduce((a, i) => a + i.qty * i.unit_price, 3.49), payment_status: "partial", amount_paid: 20, notes: null, created_at: "2026-12-22T10:00:00Z", updated_at: "" },
  items, client: { id: "c", name: "Jonas Jonaitis", email: "jonas@example.lt", phone: "+358 40 731 5110", address: "Kivikalliontie 38\n14300 Hämeenlinna\nFinland", notes: null, created_at: "" },
  settings: { company_name: "AUTAPLATE", company_code: "123456789", vat_code: "", address: "Klaipėda, Lietuva", phone: "+370 600 00000", email: "info@autaplate.com", website: "autaplate.com", iban: "LT123456789012345678", bank_name: "Swedbank, AB", swift: "HABALT22", pickup_address: "", pickup_hours: "", invoice_note: "Dėkojame už užsakymą. Gamyba pradedama gavus apmokėjimą.", invoice_note_en: "Thank you for your order. Production starts once payment is received.", contact_name: "Faustas Bubnys", beneficiary: "Faustas Bubnys", vat_rate: 0 }, lang,
});
writeFileSync(out, pdf); console.log("pdf bytes", pdf.length);
