export type OrderStatus = "new" | "paid" | "in_production" | "ready" | "done";
export type PaymentStatus = "unpaid" | "partial" | "paid";
export type DeliveryType = "pickup" | "omniva" | "dpd";

export type Client = { id: string; name: string; email: string | null; phone: string | null; address: string | null; notes: string | null; created_at: string };
export type Service = { id: string; name: string; description: string | null; default_price: number; photo_path: string | null; sort: number; active: boolean };
export type OrderItem = { id: string; order_id: string; position: number; description: string; qty: number; unit_price: number };
export type Order = {
  id: string; order_number: string; client_id: string; status: OrderStatus; status_changed_at: string;
  car_make: string | null; car_model: string | null; car_year: number | null; car_vin: string | null;
  delivery_type: DeliveryType; delivery_address: string | null; tracking_number: string | null; shipping_price: number;
  total: number; payment_status: PaymentStatus; amount_paid: number; notes: string | null; created_at: string; updated_at: string;
};
export type Settings = {
  company_name: string; company_code: string; vat_code: string; address: string; phone: string; email: string; website: string;
  iban: string; bank_name: string; swift: string; pickup_address: string; pickup_hours: string; invoice_note: string; invoice_note_en: string; contact_name: string; beneficiary: string; vat_rate: number;
};
export type EmailLog = { id: string; order_id: string; to_status: OrderStatus | null; to_email: string; subject: string; success: boolean; error: string | null; sent_at: string; attachment_name: string | null };
