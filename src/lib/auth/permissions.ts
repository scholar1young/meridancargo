export const PERMISSIONS = {
  "customers.view": "View customer accounts",
  "customers.manage": "Create, suspend and manage customer accounts",
  "shipments.view": "View shipments",
  "shipments.manage": "Create and edit shipments",
  "tracking.manage": "Post tracking events and status updates",
  "quotes.view": "View quote requests",
  "quotes.manage": "Review and respond to quotes",
  "bookings.manage": "Approve and convert booking requests",
  "pickups.manage": "Manage pickup requests",
  "invoices.view": "View invoices",
  "invoices.manage": "Create and edit invoices",
  "payments.view": "View payments",
  "payments.manage": "Record and update payments",
  "documents.view": "View documents",
  "documents.manage": "Upload and remove documents",
  "messages.view": "View customer messages",
  "messages.manage": "Reply to customer messages",
  "support.manage": "Manage support tickets and contact submissions",
  "reports.view": "View reports and export data",
  "content.manage": "Manage website content, FAQs and testimonials",
  "locations.manage": "Manage locations",
  "services.manage": "Manage services",
  "rates.manage": "Manage shipping rates",
  "staff.manage": "Manage staff accounts",
  "roles.manage": "Manage roles and permissions",
  "settings.manage": "Manage platform settings",
  "audit.view": "View audit logs",
} as const;

export type Permission = keyof typeof PERMISSIONS;
export const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as Permission[];

export const ROLE_DEFS: { key: string; name: string; description: string; permissions: Permission[] }[] = [
  { key: "super_admin", name: "Super Admin", description: "Full unrestricted access", permissions: ALL_PERMISSIONS },
  {
    key: "operations_admin",
    name: "Operations Admin",
    description: "Runs day-to-day operations across shipments, customers and bookings",
    permissions: ALL_PERMISSIONS.filter((p) => !["roles.manage", "staff.manage", "settings.manage"].includes(p)),
  },
  {
    key: "customer_support",
    name: "Customer Support",
    description: "Handles customer messages, tickets and quote enquiries",
    permissions: ["customers.view", "shipments.view", "quotes.view", "quotes.manage", "messages.view", "messages.manage", "support.manage", "documents.view", "invoices.view", "pickups.manage"],
  },
  {
    key: "finance",
    name: "Finance",
    description: "Invoicing, payments and revenue reporting",
    permissions: ["customers.view", "shipments.view", "quotes.view", "invoices.view", "invoices.manage", "payments.view", "payments.manage", "reports.view", "documents.view"],
  },
  {
    key: "logistics_manager",
    name: "Logistics Manager",
    description: "Oversees shipments, tracking, pickups and rates",
    permissions: ["customers.view", "shipments.view", "shipments.manage", "tracking.manage", "quotes.view", "quotes.manage", "bookings.manage", "pickups.manage", "documents.view", "documents.manage", "locations.manage", "rates.manage", "reports.view", "messages.view"],
  },
  {
    key: "warehouse_staff",
    name: "Warehouse Staff",
    description: "Updates tracking and handles documents at facilities",
    permissions: ["shipments.view", "tracking.manage", "documents.view", "documents.manage"],
  },
  {
    key: "dispatcher",
    name: "Dispatcher",
    description: "Schedules pickups and posts delivery updates",
    permissions: ["shipments.view", "tracking.manage", "pickups.manage", "customers.view"],
  },
  {
    key: "viewer",
    name: "Viewer",
    description: "Read-only access to operations data",
    permissions: ["customers.view", "shipments.view", "quotes.view", "invoices.view", "payments.view", "documents.view", "reports.view"],
  },
];
