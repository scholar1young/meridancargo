export type EmailTemplate =
  | "quote_confirmation"
  | "quote_response"
  | "shipment_confirmation"
  | "tracking_update"
  | "pickup_confirmation"
  | "delivery_confirmation"
  | "invoice_notification"
  | "payment_received"
  | "password_setup"
  | "password_reset"
  | "account_activation"
  | "support_message"
  | "contact_received"
  | "contact_reply";
type Data = Record<string, string | number | null | undefined>;

const esc = (v: unknown) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function layout(title: string, body: string, cta?: { label: string; url: string }) {
  return `<!doctype html><html><body style="margin:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px">
<table width="600" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:8px;overflow:hidden">
<tr><td style="background:#0b1f3a;padding:20px 28px;color:#fff;font-size:20px;font-weight:bold">MERIDANCARGO</td></tr>
<tr><td style="padding:28px"><h1 style="font-size:20px;margin:0 0 16px">${esc(title)}</h1>${body}
${cta ? `<p style="margin:28px 0"><a href="${esc(cta.url)}" style="background:#f59e0b;color:#0b1f3a;padding:12px 22px;border-radius:6px;text-decoration:none;font-weight:bold">${esc(cta.label)}</a></p>` : ""}
</td></tr>
<tr><td style="padding:18px 28px;background:#f8fafc;color:#64748b;font-size:12px">Meridancargo · Global Shipping. Local Expertise.<br/>This is an automated message. Please do not share your credentials with anyone.</td></tr>
</table></td></tr></table></body></html>`;
}

const p = (t: string) => `<p style="line-height:1.6;margin:0 0 12px">${t}</p>`;

export function renderTemplate(template: EmailTemplate, d: Data): { subject: string; html: string } {
  switch (template) {
    case "quote_confirmation":
      return {
        subject: `Quote request received — ${d.reference}`,
        html: layout("We've received your quote request", p(`Dear ${esc(d.name)},`) + p(`Thank you for requesting a quote from Meridancargo. Your reference is <b>${esc(d.reference)}</b>.`) + p(`Route: <b>${esc(d.route)}</b>. A logistics specialist will review your request and respond with a final price, usually within one business day.`), d.url ? { label: "View quote status", url: String(d.url) } : undefined),
      };
    case "quote_response":
      return {
        subject: `Your Meridancargo quote ${d.reference}`,
        html: layout("Your quote is ready", p(`Dear ${esc(d.name)},`) + p(`We've reviewed quote <b>${esc(d.reference)}</b>. Price: <b>${esc(d.price)}</b>, valid until ${esc(d.validUntil)}.`) + (d.notes ? p(esc(d.notes)) : "") + p("You can accept the quote online to proceed with booking."), d.url ? { label: "Review & accept quote", url: String(d.url) } : undefined),
      };
    case "shipment_confirmation":
      return {
        subject: `Shipment confirmed — ${d.trackingNumber}`,
        html: layout("Your shipment has been created", p(`Dear ${esc(d.name)},`) + p(`Your shipment from <b>${esc(d.origin)}</b> to <b>${esc(d.destination)}</b> has been created.`) + p(`Tracking number: <b style="font-size:18px">${esc(d.trackingNumber)}</b>`), { label: "Track shipment", url: String(d.url) }),
      };
    case "tracking_update":
      return {
        subject: `Update for ${d.trackingNumber}: ${d.status}`,
        html: layout(`Shipment update: ${d.status}`, p(`Shipment <b>${esc(d.trackingNumber)}</b> status changed to <b>${esc(d.status)}</b>${d.location ? ` at ${esc(d.location)}` : ""}.`) + (d.description ? p(esc(d.description)) : ""), { label: "View tracking", url: String(d.url) }),
      };
    case "pickup_confirmation":
      return {
        subject: `Pickup ${d.status} — ${d.reference}`,
        html: layout(`Pickup ${d.status}`, p(`Pickup <b>${esc(d.reference)}</b> is ${esc(d.status)} for <b>${esc(d.date)}</b> (${esc(d.window)}).`) + (d.agent ? p(`Assigned agent: ${esc(d.agent)}`) : ""), d.url ? { label: "View pickup", url: String(d.url) } : undefined),
      };
    case "delivery_confirmation":
      return {
        subject: `Delivered — ${d.trackingNumber}`,
        html: layout("Your shipment has been delivered", p(`Shipment <b>${esc(d.trackingNumber)}</b> was delivered${d.location ? ` in ${esc(d.location)}` : ""}.`) + p("Thank you for shipping with Meridancargo."), { label: "View details", url: String(d.url) }),
      };
    case "invoice_notification":
      return {
        subject: `Invoice ${d.invoiceNumber} — ${d.total}`,
        html: layout(`Invoice ${d.invoiceNumber}`, p(`A new invoice for <b>${esc(d.total)}</b> has been issued to your account, due <b>${esc(d.dueDate)}</b>.`), { label: "View invoice", url: String(d.url) }),
      };
    case "payment_received":
      return {
        subject: `Payment received — ${d.invoiceNumber}`,
        html: layout("Payment received", p(`We've received your payment of <b>${esc(d.amount)}</b> for invoice <b>${esc(d.invoiceNumber)}</b>. Thank you.`), d.url ? { label: "View invoice", url: String(d.url) } : undefined),
      };
    case "password_setup":
      return {
        subject: "Set up your Meridancargo portal access",
        html: layout("Your customer portal account is ready", p(`Dear ${esc(d.name)},`) + p("A Meridancargo administrator has created a customer portal account for you. Use the secure link below to set your password. The link expires in 72 hours.") + p(`Account number: <b>${esc(d.accountNumber)}</b>`), { label: "Set my password", url: String(d.url) }),
      };
    case "password_reset":
      return {
        subject: "Reset your Meridancargo password",
        html: layout("Password reset", p("We received a request to reset your password. The link expires in 1 hour. If you did not request this, you can ignore this email.") , { label: "Reset password", url: String(d.url) }),
      };
    case "account_activation":
      return {
        subject: "Your Meridancargo account is active",
        html: layout("Account activated", p(`Dear ${esc(d.name)},`) + p("Your Meridancargo customer portal account is now active."), { label: "Sign in", url: String(d.url) }),
      };
    case "support_message":
      return {
        subject: `New message: ${d.subject}`,
        html: layout("You have a new message", p(`Regarding: <b>${esc(d.subject)}</b>`) + p(esc(d.preview)), { label: "Open conversation", url: String(d.url) }),
      };
    case "contact_received":
      return {
        subject: `We received your enquiry — ${d.reference}`,
        html: layout("Thank you for contacting Meridancargo", p(`Dear ${esc(d.name)},`) + p(`Your enquiry (<b>${esc(d.reference)}</b>) has been received. Our team will respond shortly.`)),
      };
    case "contact_reply":
      return {
        subject: `Response to your enquiry — ${d.reference}`,
        html: layout(
          `Response to your enquiry`,
          p(`Dear ${esc(d.name)},`) +
            p(`Our team has responded to your enquiry (${esc(d.reference)}), regarding: <b>${esc(d.subject)}</b>.`) +
            `<div style="white-space:pre-wrap;line-height:1.7;background:#f8fafc;border-left:3px solid #f59e0b;padding:16px;margin:18px 0">${esc(d.body)}</div>` +
            p("If you need further assistance, please reply to this email or contact our team."),
        ),
     };
  }
}