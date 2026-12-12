import { prisma } from "@/lib/prisma";

export const residents = [
  {
    slug: "wren",
    name: "Wren",
  },
  {
    slug: "lantern",
    name: "Lantern",
  },
  {
    slug: "sage",
    name: "Sage",
  },
] as const;

export type ResidentSlug = (typeof residents)[number]["slug"];

export function isResidentSlug(value: unknown): value is ResidentSlug {
  return residents.some((resident) => resident.slug === value);
}

export async function getResidents() {
  const agents = await prisma.agent.findMany({
    where: { name: { in: residents.map((resident) => resident.name) }, ownerType: "anonymous" },
    include: {
      signals: {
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
    agent: agents.find((candidate) => candidate.name === definition.name) ?? null,
  }));
}
