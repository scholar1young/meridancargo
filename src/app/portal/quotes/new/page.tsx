import { eq } from "drizzle-orm";
import { db } from "@/db";
import { customerProfiles } from "@/db/schema";
import { requireCustomer } from "@/lib/auth/guards";
import { PageHeader } from "@/components/ui";
import { QuoteForm } from "@/components/public/QuoteForm";

export const metadata = { title: "Request a Quote" };

export default async function PortalNewQuote() {
  const me = await requireCustomer();
  const [p] = await db.select().from(customerProfiles).where(eq(customerProfiles.userId, me.id));
  return (
    <>
      <PageHeader title="Request a Quote" subtitle="Your account details are pre-filled. The quote will be linked to your account." />
      <QuoteForm portal prefill={{ name: me.name, email: me.email, company: p?.companyName ?? "", phone: p?.phone ?? "", country: p?.country ?? "", city: p?.city ?? "" }} />
    </>
  );
}
