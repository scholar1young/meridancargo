import { publicTrack } from "@/lib/tracking";
import { rateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/request";

export const dynamic = "force-dynamic";

/** Public tracking API — returns only non-sensitive fields and public events. */
export async function GET(_req: Request, { params }: { params: Promise<{ number: string }> }) {
  const ip = await getClientIp();
  const rl = rateLimit(`api-track:${ip}`, 60, 10 * 60_000);
  if (!rl.ok) return Response.json({ error: "Too many requests" }, { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } });
  const { number } = await params;
  const r = await publicTrack(decodeURIComponent(number));
  if (!r) return Response.json({ error: "Shipment not found" }, { status: 404 });
  return Response.json(r);
}
