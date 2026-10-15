import { eq } from "drizzle-orm";
import { db } from "@/db";
import { documents } from "@/db/schema";
import { getSessionUser } from "@/lib/auth/session";
import { readUpload } from "@/lib/storage";

export const dynamic = "force-dynamic";

/** Authorised document download. Customers may only access their own, customer-visible documents. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user || user.mustChangePassword) return new Response("Unauthorized", { status: 401 });
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const [doc] = await db.select().from(documents).where(eq(documents.id, id));
  if (!doc) return new Response("Not found", { status: 404 });
  const allowed = user.userType === "staff" ? user.permissions.has("documents.view") || user.permissions.has("messages.view") : doc.customerId === user.id && doc.visibleToCustomer;
  if (!allowed) return new Response("Not found", { status: 404 });
  try {
    const buf = await readUpload(doc.storageKey);
    return new Response(new Uint8Array(buf), {
      headers: {
        "Content-Type": doc.mimeType,
        "Content-Disposition": `attachment; filename="${doc.fileName.replace(/"/g, "")}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("File unavailable", { status: 410 });
  }
}
