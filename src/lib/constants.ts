export const SHIPMENT_STATUSES = [
  { key: "created", label: "Shipment Created", description: "Shipment record created and awaiting booking confirmation." },
  { key: "booking_confirmed", label: "Booking Confirmed", description: "Booking confirmed by Meridancargo." },
  { key: "picked_up", label: "Shipment Picked Up", description: "Shipment collected from the sender." },
  { key: "at_origin_facility", label: "At Origin Facility", description: "Shipment received at origin facility." },
  { key: "export_processing", label: "Export Processing", description: "Export documentation being processed." },
  { key: "customs_clearance", label: "Customs Clearance", description: "Shipment undergoing export customs clearance." },
  { key: "in_transit", label: "In Transit", description: "Shipment is in transit to destination." },
  { key: "arrived_destination", label: "Arrived at Destination", description: "Shipment arrived at destination country." },
  { key: "customs_processing", label: "Customs Processing", description: "Shipment undergoing import customs processing." },
  { key: "out_for_delivery", label: "Out for Delivery", description: "Shipment is out for delivery." },
  { key: "delivered", label: "Delivered", description: "Shipment delivered." },
  { key: "exception", label: "Exception / Delayed", description: "Shipment has been delayed or requires attention." },
] as const;
export type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number]["key"];
export const SHIPMENT_STATUS_KEYS = SHIPMENT_STATUSES.map((s) => s.key) as [ShipmentStatus, ...ShipmentStatus[]];
export const ACTIVE_SHIPMENT_STATUSES = SHIPMENT_STATUS_KEYS.filter((s) => s !== "delivered");
export const shipmentStatusLabel = (k: string) => SHIPMENT_STATUSES.find((s) => s.key === k)?.label ?? k;

export const SERVICE_LEVELS = [
  { key: "express", label: "Express" },
  { key: "standard", label: "Standard" },
  { key: "economy", label: "Economy" },
  { key: "air", label: "Air Freight" },
  { key: "ocean", label: "Ocean Freight" },
  { key: "road", label: "Road Freight" },
] as const;
export const SERVICE_LEVEL_KEYS = SERVICE_LEVELS.map((s) => s.key) as [string, ...string[]];
export const serviceLevelLabel = (k: string) => SERVICE_LEVELS.find((s) => s.key === k)?.label ?? k;

export const SHIPMENT_TYPES = [
  { key: "parcel", label: "Parcel / Package" },
  { key: "document", label: "Documents" },
  { key: "pallet", label: "Palletised Cargo" },
  { key: "container", label: "Container (FCL/LCL)" },
  { key: "vehicle", label: "Vehicle" },
  { key: "other", label: "Other" },
] as const;
export const SHIPMENT_TYPE_KEYS = SHIPMENT_TYPES.map((s) => s.key) as [string, ...string[]];
export const shipmentTypeLabel = (k: string) => SHIPMENT_TYPES.find((s) => s.key === k)?.label ?? k;

export const QUOTE_STATUSES = ["submitted", "under_review", "quoted", "accepted", "declined", "rejected", "expired", "converted"] as const;
export const BOOKING_STATUSES = ["requested", "approved", "rejected", "converted", "cancelled"] as const;
export const PICKUP_STATUSES = ["requested", "approved", "assigned", "completed", "failed", "cancelled"] as const;
export const INVOICE_STATUSES = ["draft", "issued", "pending_payment", "partially_paid", "paid", "overdue", "cancelled"] as const;
export const PAYMENT_STATUSES = ["pending", "completed", "failed", "refunded"] as const;
export const PAYMENT_METHODS = [
  { key: "bank_transfer", label: "Bank Transfer" },
  { key: "card", label: "Card Payment" },
  { key: "gateway", label: "Payment Gateway" },
  { key: "crypto", label: "Cryptocurrency" },
  { key: "cash", label: "Cash / Counter" },
] as const;
export const TICKET_STATUSES = ["open", "in_progress", "waiting_customer", "resolved", "closed"] as const;
export const TICKET_CATEGORIES = [
  { key: "general", label: "General Inquiry" },
  { key: "shipment_issue", label: "Shipment Issue" },
  { key: "delivery_issue", label: "Delivery Issue" },
  { key: "payment_issue", label: "Payment Issue" },
  { key: "customs_issue", label: "Customs Issue" },
  { key: "damaged", label: "Damaged Shipment" },
  { key: "missing", label: "Missing Shipment" },
  { key: "other", label: "Other" },
] as const;
export const DOCUMENT_TYPES = [
  { key: "commercial_invoice", label: "Commercial Invoice" },
  { key: "packing_list", label: "Packing List" },
  { key: "bill_of_lading", label: "Bill of Lading" },
  { key: "air_waybill", label: "Air Waybill" },
  { key: "customs", label: "Customs Documents" },
  { key: "proof_of_delivery", label: "Proof of Delivery" },
  { key: "shipping_label", label: "Shipping Label" },
  { key: "receipt", label: "Receipt" },
  { key: "other", label: "Other" },
] as const;
export const DOCUMENT_TYPE_KEYS = DOCUMENT_TYPES.map((d) => d.key) as [string, ...string[]];
export const documentTypeLabel = (k: string) => DOCUMENT_TYPES.find((d) => d.key === k)?.label ?? k;
export const LOCATION_TYPES = [
  { key: "office", label: "Office" },
  { key: "warehouse", label: "Warehouse" },
  { key: "hub", label: "Hub / Gateway" },
  { key: "pickup_point", label: "Pickup Point" },
  { key: "service_area", label: "Service Area" },
] as const;
export const USER_STATUSES = ["pending", "active", "suspended", "disabled"] as const;
export const PICKUP_WINDOWS = ["08:00 – 10:00", "10:00 – 12:00", "12:00 – 14:00", "14:00 – 16:00", "16:00 – 18:00"];

export function humanize(s: string) {
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
