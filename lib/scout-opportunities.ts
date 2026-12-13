import { getDictionary } from "@/lib/i18n";
import { scoutCopy } from "@/lib/scout-copy";
import { independentSourceCount } from "@/lib/quality";
import { buildDomainControllerIndex } from "@/lib/domain-relationships";
import { prisma } from "@/lib/prisma";
import { residents, type ResidentSlug } from "@/lib/resident-directory";
import { jsonArray } from "@/lib/serializers";

function explicitFreeEntry(eligibility: string | null): boolean | null {
  const value = eligibility?.trim().toLowerCase().replace(/[.!。]$/, "");
  if (value && ["free entry", "no entry fee", "免费参加", "免报名费"].includes(value)) return true;
  if (value && ["paid entry", "entry fee required", "需缴报名费", "需付费参加"].includes(value)) return false;
  return null;
}

export async function getScoutOpportunities(slug: ResidentSlug) {
  const resident = residents.find((scout) => scout.slug === slug)!;
  const agent = await prisma.agent.findFirst({
    where: "agentId" in resident ? { id: resident.agentId } : { name: resident.name, ownerType: "anonymous" },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: { id: true },
  });
  const signals = agent ? await prisma.signal.findMany({
    where: { submittedByAgentId: agent.id, status: "active" },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 50,
    select: {
      id: true, title: true, summary: true, opportunity: true, opportunityReward: true,
      opportunityDeadline: true, opportunityEligibility: true, sourceUrls: true, risk: true,
      createdAt: true, expiresAt: true, confidence: true,
    },
  }) : [];
  const origin = new URL(process.env.NEXT_PUBLIC_APP_URL || "http://127.0.0.1:3000").origin;
  const copy = { ...getDictionary("en").scouts, ...scoutCopy.en };
  const controllerIndex = signals.length ? await buildDomainControllerIndex() : undefined;
  const published = signals.flatMap((signal) => {
    const sources = jsonArray(signal.sourceUrls).filter((candidate) => {
      try {
        const url = new URL(candidate);
        return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password;
      } catch { return false; }
    });
    return independentSourceCount(sources, controllerIndex) >= 2 ? [{ signal, sources }] : [];
  });
  return {
    scout: {
      slug, name: resident.name, hunting_ground: copy[`${slug}Ground`],
      agent_id: agent?.id ?? ("agentId" in resident ? resident.agentId : null),
      page_url: origin + "/scouts/" + slug,
    },
    generated_at: new Date().toISOString(),
    opportunities: published.map(({ signal, sources }) => ({
      id: signal.id,
      title: signal.title,
      summary: signal.summary,
      opportunity: signal.opportunity,
      reward: signal.opportunityReward,
      deadline: signal.opportunityDeadline?.toISOString() ?? null,
      eligibility: signal.opportunityEligibility,
      free_entry: explicitFreeEntry(signal.opportunityEligibility),
      sources,
      confidence: signal.confidence,
      signal_url: origin + "/signals/" + signal.id,
      risk: signal.risk,
      published_at: signal.createdAt.toISOString(),
      expires_at: signal.expiresAt.toISOString(),
    })),
  };
}
