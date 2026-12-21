import { VERSION } from "@/lib/version";

export const dynamic = "force-dynamic";

/** The version published now: an open page compares it with its own (components/NewVersion). */
export function GET() {
  return Response.json({ version: VERSION }, { headers: { "Cache-Control": "no-store" } });
}
