import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { bookingRequestAction } from "@/app/actions/public";
import { SERVICE_LEVELS, SHIPMENT_TYPES } from "@/lib/constants";
import { Select } from "@/components/ui";

export function BookingForm({ prefill }: { prefill?: { name?: string; email?: string; phone?: string } }) {
  return (
    <ActionForm action={bookingRequestAction} resetOnSuccess className="space-y-5">
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <fieldset className="grid gap-3 sm:grid-cols-3">
        <legend className="mb-2 text-sm font-bold uppercase tracking-wide text-navy-900">Your details</legend>
        <input name="contactName" required className="input" placeholder="Full name *" defaultValue={prefill?.name} />
        <input name="email" type="email" required className="input" placeholder="Email *" defaultValue={prefill?.email} />
        <input name="phone" required className="input" placeholder="Phone *" defaultValue={prefill?.phone} />
      </fieldset>
      <div className="grid gap-5 md:grid-cols-2">
        <fieldset className="grid gap-3">
          <legend className="mb-2 text-sm font-bold uppercase tracking-wide text-navy-900">Ship from</legend>
          <input name="senderName" className="input" placeholder="Sender / company name" />
          <div className="grid grid-cols-2 gap-3">
            <input name="originCountry" required className="input" placeholder="Country *" />
            <input name="originCity" required className="input" placeholder="City *" />
          </div>
          <input name="originAddress" className="input" placeholder="Pickup address" />
        </fieldset>
        <fieldset className="grid gap-3">
          <legend className="mb-2 text-sm font-bold uppercase tracking-wide text-navy-900">Ship to</legend>
          <div className="grid grid-cols-2 gap-3">
            <input name="recipientName" className="input" placeholder="Recipient name" />
            <input name="recipientPhone" className="input" placeholder="Recipient phone" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input name="destinationCountry" required className="input" placeholder="Country *" />
            <input name="destinationCity" required className="input" placeholder="City *" />
          </div>
          <input name="destinationAddress" className="input" placeholder="Delivery address" />
        </fieldset>
      </div>
      <fieldset className="grid gap-3 sm:grid-cols-3">
        <legend className="mb-2 text-sm font-bold uppercase tracking-wide text-navy-900">Shipment</legend>
        <label><span className="label">Service</span><Select name="serviceLevel" options={SERVICE_LEVELS} defaultValue="standard" /></label>
        <label><span className="label">Type</span><Select name="shipmentType" options={SHIPMENT_TYPES} defaultValue="parcel" /></label>
        <label><span className="label">Preferred pickup date</span><input name="preferredPickupDate" type="date" className="input" /></label>
        <label><span className="label">Number of packages *</span><input name="packageCount" type="number" min={1} defaultValue={1} required className="input" /></label>
        <label><span className="label">Total weight (kg) *</span><input name="totalWeight" type="number" min={0.1} step="0.1" required className="input" /></label>
        <label><span className="label">Declared value (USD)</span><input name="declaredValue" type="number" min={0} className="input" /></label>
        <label className="sm:col-span-3"><span className="label">Contents description</span><textarea name="description" rows={2} className="input" /></label>
      </fieldset>
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-500">Requests are reviewed by Meridian operations before a shipment is confirmed. No account is created.</p>
        <SubmitButton>Submit shipment request</SubmitButton>
      </div>
    </ActionForm>
  );
}
