import { prisma } from "@/lib/prisma";

import { residents } from "@/lib/resident-directory";
export * from "@/lib/resident-directory";

export async function getResidents() {
  const agents = await prisma.agent.findMany({
    where: { OR: residents.map((resident) => "agentId" in resident
      ? { id: resident.agentId }
      : { name: resident.name, ownerType: "anonymous" }) },
    include: {
      signals: {
        where: { status: "active" },
        select: { id: true, title: true, summary: true, createdAt: true, sourceUrls: true, opportunityReward: true, opportunityDeadline: true, opportunityEligibility: true, risk: true },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
      _count: { select: { signals: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  return residents.map((definition) => ({
    ...definition,
    agent: agents.find((candidate) => "agentId" in definition
      ? candidate.id === definition.agentId
      : candidate.name === definition.name && candidate.ownerType === "anonymous") ?? null,
  }));
}
