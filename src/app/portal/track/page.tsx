import { requireCustomer } from "@/lib/auth/guards";
import { publicTrack } from "@/lib/tracking";
import { PageHeader, Card } from "@/components/ui";
import { TrackForm } from "@/components/public/TrackForm";
import { TrackingSummary, TrackingHistory } from "@/components/TrackingTimeline";

export const metadata = { title: "Track Shipment" };

export default async function PortalTrack({ searchParams }: { searchParams: Promise<{ number?: string }> }) {
  await requireCustomer();
  const { number } = await searchParams;
  const r = number ? await publicTrack(number) : null;
  return (
    <>
      <PageHeader title="Track Shipment" subtitle="Track any Meridancargo shipment by tracking number." />
      <div className="card mb-6 p-5"><TrackForm defaultValue={number ?? ""} action="/portal/track" /></div>
      {number && !r && <div className="card p-6 text-center text-sm text-slate-600">No shipment found for “{number}”.</div>}
      {r && (
        <div className="space-y-6">
          <TrackingSummary trackingNumber={r.trackingNumber} status={r.status} origin={`${r.originCity}, ${r.originCountry}`} destination={`${r.destinationCity}, ${r.destinationCountry}`} service={r.serviceLabel} type={r.typeLabel} estimatedDelivery={r.estimatedDelivery} actualDelivery={r.actualDelivery} currentLocation={r.currentLocation} updatedAt={r.updatedAt} />
          <Card title="Shipment history"><TrackingHistory events={r.events} /></Card>
        </div>
      )}
    </>
  );
}
