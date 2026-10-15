import Link from "next/link";
import { requireStaff } from "@/lib/auth/guards";
import { customerOptions } from "@/lib/admin-data";
import { PageHeader, Card } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { ShipmentFields } from "@/components/admin/ShipmentFields";
import { createShipmentAction } from "@/app/actions/admin/operations";

export const metadata = { title: "New Shipment" };

export default async function NewShipment() {
  await requireStaff("shipments.manage");
  const customers = await customerOptions();
  return (
    <>
      <Link href="/admin/shipments" className="text-sm text-slate-500 hover:underline">← Shipments</Link>
      <PageHeader title="Create shipment" subtitle="A unique, immutable MER tracking number is generated automatically." />
      <Card>
        <ActionForm action={createShipmentAction} className="space-y-5">
          <ShipmentFields customers={customers} isNew s={{ currency: "USD" }} />
          <SubmitButton>Create shipment & generate tracking number</SubmitButton>
        </ActionForm>
      </Card>
    </>
  );
}
