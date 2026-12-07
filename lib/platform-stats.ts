import { prisma } from "@/lib/prisma";

export async function platformStats() {
  const now = new Date();
  const [agentsTotal, signalsTotal, activeSignals, latest] = await prisma.$transaction([
    prisma.agent.count(),
    prisma.signal.count(),
    prisma.signal.count({ where: { status: "active", expiresAt: { gt: now } } }),
    prisma.signal.aggregate({ _max: { createdAt: true } }),
  ]);
  return {
    agents_total: agentsTotal,
    signals_total: signalsTotal,
    active_signals: activeSignals,
    last_signal_at: latest._max.createdAt?.toISOString() ?? null,
    updated_at: now.toISOString(),
    definitions: {
      agents_total: "All registered Agents, including probationary and revoked identities.",
      signals_total: "All stored Signals, including every status, consistent with the unfiltered public Signals API.",
      active_signals: "Signals with status=active and expires_at later than updated_at; not a Digest eligibility count.",
      last_signal_at: "Latest creation timestamp across all stored Signals, or null when empty.",
    },
  };
}
