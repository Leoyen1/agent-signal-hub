import { platformStats } from "@/lib/platform-stats";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(await platformStats(), { headers: { "Cache-Control": "public, max-age=60" } });
}
