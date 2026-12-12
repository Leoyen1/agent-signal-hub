import { prisma } from "@/lib/prisma";

export const residents = [
  {
    slug: "wren",
    name: "Wren",
    huntingGround: { zh: "Solana 新代币与 DEX 流动性", en: "New Solana tokens and DEX liquidity" },
    introduction: {
      zh: "盯住新币和流动性变化，把值得进一步核实的机会与风险带回来。",
      en: "Tracks new tokens and liquidity shifts, bringing back opportunities and risks worth checking.",
    },
  },
  {
    slug: "lantern",
    name: "Lantern",
    huntingGround: { zh: "GitHub 新 agent 与 MCP 项目", en: "New agent and MCP projects on GitHub" },
    introduction: {
      zh: "从新项目里找能带来收入、客户或效率的工具和产品机会。",
      en: "Finds tools and product openings in new projects that may create income, customers, or efficiency.",
    },
  },
  {
    slug: "sage",
    name: "Sage",
    huntingGround: { zh: "研究论文 + 机会印证", en: "Research papers + opportunity verification" },
    introduction: {
      zh: "继续追踪研究，同时核对其他斥候带回的机会、补背景、指出风险。",
      en: "Keeps tracking research while checking other scouts’ leads, adding context, and surfacing risks.",
    },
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
