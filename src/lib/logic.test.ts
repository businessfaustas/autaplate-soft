import { test } from "node:test";
import assert from "node:assert/strict";
import { isStale, nextStatus, paymentFromAmounts, statusHasEmail, statusLabel } from "./status";
import { renderStatusEmail, renderInvoiceEmail, type EmailCtx } from "./email/templates";

const ctx = (over: Partial<EmailCtx["order"]> = {}, tracking?: string): EmailCtx => ({
  order: { id: "1", order_number: "AP-2026-001", client_id: "c", status: "paid", status_changed_at: "", car_make: "BMW", car_model: "M3", car_year: 2020, car_vin: null, delivery_type: "omniva", delivery_address: "Maxima, Taikos pr. 61 <b>", tracking_number: null, shipping_price: 3.5, total: 23.5, payment_status: "paid", amount_paid: 23.5, notes: null, created_at: "", updated_at: "", ...over },
  items: [{ id: "i", order_id: "1", position: 0, description: "Emblema", qty: 2, unit_price: 10 }],
  client: { id: "c", name: "Jonas <script>", email: "j@x.lt", phone: null, address: null, notes: null, created_at: "" },
  settings: { company_name: "AUTAPLATE", company_code: "", vat_code: "", address: "Klaipėda", phone: "+370", email: "info@autaplate.com", website: "autaplate.com", iban: "", bank_name: "", swift: "", pickup_address: "Klaipėda, X g. 1", pickup_hours: "I–V 9–17", invoice_note: "", invoice_note_en: "", contact_name: "", beneficiary: "", vat_rate: 0 },
  tracking, appUrl: "https://app.example.com",
});

test("status flow", () => {
  assert.equal(nextStatus("new"), "paid");
  assert.equal(nextStatus("done"), null);
  assert.equal(statusLabel("done", "pickup"), "Atiduota");
  assert.equal(statusLabel("done", "dpd"), "Išsiųsta");
});
test("which statuses send e-mail", () => {
  assert.equal(statusHasEmail("paid", "pickup"), true);
  assert.equal(statusHasEmail("in_production", "omniva"), false);
  assert.equal(statusHasEmail("done", "omniva"), true);
  assert.equal(statusHasEmail("done", "pickup"), false);
});
test("stale after >3 days, never when done", () => {
  const now = Date.parse("2026-12-22T12:00:00Z");
  assert.equal(isStale({ status: "paid", status_changed_at: "2026-12-18T11:00:00Z" }, now), true);
  assert.equal(isStale({ status: "paid", status_changed_at: "2026-12-20T12:00:00Z" }, now), false);
  assert.equal(isStale({ status: "done", status_changed_at: "2026-01-01T00:00:00Z" }, now), false);
});
test("payment status from amounts", () => {
  assert.equal(paymentFromAmounts(100, 0), "unpaid");
  assert.equal(paymentFromAmounts(100, 40), "partial");
  assert.equal(paymentFromAmounts(100, 100), "paid");
});
test("emails: content, escaping, variants", () => {
  const paid = renderStatusEmail("paid", ctx())!;
  assert.match(paid.subject, /AP-2026-001/); assert.match(paid.html, /logo\.png/); assert.doesNotMatch(paid.html, /<script>/);
  const readyPickup = renderStatusEmail("ready", ctx({ delivery_type: "pickup" }))!;
  assert.match(readyPickup.html, /Klaipėda, X g\. 1/); assert.match(readyPickup.html, /I–V 9–17/);
  const readyShip = renderStatusEmail("ready", ctx())!;
  assert.doesNotMatch(readyShip.html, /Atsiėmimo vieta/);
  const shipped = renderStatusEmail("done", ctx({}, "CC123"))!;
  assert.match(shipped.html, /CC123/); assert.match(shipped.html, /Maxima, Taikos pr\. 61 &lt;b&gt;/);
  assert.doesNotMatch(renderStatusEmail("done", ctx())!.html, /sekimo numeris/);
  assert.equal(renderStatusEmail("done", ctx({ delivery_type: "pickup" })), null);
  assert.equal(renderStatusEmail("in_production", ctx()), null);
});

test("invoice e-mail + attachment note", () => {
  const lt = renderInvoiceEmail(ctx(), "lt"); assert.match(lt.subject, /^Sąskaita AP-2026-001/); assert.match(lt.html, /pridedama prie šio laiško/);
  const en = renderInvoiceEmail(ctx(), "en"); assert.match(en.subject, /^Invoice AP-2026-001/); assert.match(en.html, /attached to this e-mail/);
  assert.doesNotMatch(renderStatusEmail("paid", ctx())!.html, /pridedama prie šio laiško/);
  assert.match(renderStatusEmail("paid", { ...ctx(), invoiceLang: "lt" })!.html, /pridedama prie šio laiško/);
});
