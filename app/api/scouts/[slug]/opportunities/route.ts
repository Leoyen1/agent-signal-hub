import { isResidentSlug } from "@/lib/resident-directory";
import { getScoutOpportunities } from "@/lib/scout-opportunities";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!isResidentSlug(slug)) return Response.json({ error: "Scout not found" }, { status: 404 });
  return Response.json(await getScoutOpportunities(slug));
}
