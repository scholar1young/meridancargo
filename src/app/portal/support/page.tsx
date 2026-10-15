import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { supportTickets, shipments } from "@/db/schema";
import { requireCustomer } from "@/lib/auth/guards";
import { getContent } from "@/lib/content";
import { PageHeader, Card, StatusBadge, TableWrap, Select } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { createTicketAction } from "@/app/actions/portal";
import { TICKET_CATEGORIES } from "@/lib/constants";
import { fmtDateTime } from "@/lib/format";

export const metadata = { title: "Support" };

export default async function PortalSupport({ searchParams }: { searchParams: Promise<{ shipment?: string }> }) {
  const me = await requireCustomer();
  const { shipment } = await searchParams;
  const [tickets, ships, contact] = await Promise.all([
    db.select().from(supportTickets).where(eq(supportTickets.customerId, me.id)).orderBy(desc(supportTickets.updatedAt)),
    db.select({ id: shipments.id, tn: shipments.trackingNumber }).from(shipments).where(eq(shipments.customerId, me.id)),
    getContent("contact"),
  ]);
  return (
    <>
      <PageHeader title="Support" subtitle={`Open a ticket or call our 24/7 line: ${contact.emergencyPhone}`} />
      <div className="grid gap-6 xl:grid-cols-5">
        <div className="xl:col-span-3">
          <TableWrap>
            <table className="table">
              <thead><tr><th>Ticket</th><th>Subject</th><th>Category</th><th>Status</th><th>Updated</th></tr></thead>
              <tbody>
                {tickets.length === 0 && <tr><td colSpan={5} className="py-8 text-center text-slate-500">No tickets yet.</td></tr>}
                {tickets.map((t) => (
                  <tr key={t.id}>
                    <td><Link href={`/portal/support/${t.id}`} className="link font-mono text-xs">{t.reference}</Link></td>
                    <td>{t.subject}</td>
                    <td className="text-xs">{TICKET_CATEGORIES.find((c) => c.key === t.category)?.label}</td>
                    <td><StatusBadge status={t.status} /></td>
                    <td className="text-xs">{fmtDateTime(t.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        </div>
        <Card title="New support ticket" className="xl:col-span-2">
          <ActionForm action={createTicketAction} resetOnSuccess className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <label><span className="label">Category</span><Select name="category" options={TICKET_CATEGORIES} /></label>
              <label><span className="label">Priority</span><Select name="priority" options={["low", "normal", "high"]} defaultValue="normal" /></label>
            </div>
            <label className="block"><span className="label">Related shipment</span><select name="shipmentId" defaultValue={shipment ?? ""} className="input"><option value="">— None —</option>{ships.map((s) => <option key={s.id} value={s.id}>{s.tn}</option>)}</select></label>
            <label className="block"><span className="label">Subject</span><input name="subject" required className="input" /></label>
            <label className="block"><span className="label">Describe the issue</span><textarea name="body" rows={5} required className="input" /></label>
            <SubmitButton>Create ticket</SubmitButton>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
