import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { bookings, customerProfiles } from "@/db/schema";
import { requireCustomer } from "@/lib/auth/guards";
import { PageHeader, Card, StatusBadge } from "@/components/ui";
import { BookingForm } from "@/components/public/BookingForm";
import { fmtDate } from "@/lib/format";
import { serviceLevelLabel } from "@/lib/constants";

export const metadata = { title: "Book Shipment" };

export default async function PortalBook() {
  const me = await requireCustomer();
  const [[p], list] = await Promise.all([
    db.select().from(customerProfiles).where(eq(customerProfiles.userId, me.id)),
    db.select().from(bookings).where(eq(bookings.customerId, me.id)).orderBy(desc(bookings.createdAt)).limit(20),
  ]);
  return (
    <>
      <PageHeader title="Book a Shipment" subtitle="Submit a booking request. Our operations team will confirm and issue a tracking number." />
      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2"><BookingForm prefill={{ name: me.name, email: me.email, phone: p?.phone ?? "" }} /></Card>
        <Card title="My booking requests" bodyClass="p-0">
          {list.length === 0 ? <p className="p-5 text-sm text-slate-500">No booking requests yet.</p> : (
            <ul className="divide-y divide-slate-100">
              {list.map((b) => (
                <li key={b.id} className="p-4 text-sm">
                  <div className="flex justify-between"><span className="font-mono font-semibold">{b.reference}</span><StatusBadge status={b.status} /></div>
                  <p className="mt-1">{b.originCity} → {b.destinationCity}</p>
                  <p className="text-xs text-slate-500">{serviceLevelLabel(b.serviceLevel)} · {fmtDate(b.createdAt)}</p>
                  {b.adminNotes && b.status === "rejected" && <p className="mt-1 text-xs text-red-700">{b.adminNotes}</p>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
