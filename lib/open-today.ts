export type Filters = { free?: string; min?: string; by?: string };
type Candidate = {
  title: string; opportunityReward: string | null; opportunityDeadline: Date | null;
  expiresAt: Date; evidence: string;
};

export function listing(signal: Candidate, sources: string[], filters: Filters, now: Date) {
  const deadline = signal.opportunityDeadline;
  const reward = signal.opportunityReward?.trim();
  if (!signal.title.trim() || !deadline || deadline <= now || signal.expiresAt <= now || !reward) return null;
  const lines = signal.evidence.split(/\r?\n/).map(line => line.trim());
  function field(key: string) {
    const matches = lines.filter(line => line.startsWith(key + ":"));
    return matches.length === 1 ? matches[0].slice(key.length + 1).trim() : "";
  }
  const official = field("official_url");
  const verified = field("verified_at");
  const fee = field("entry_fee");
  if (!sources.includes(official) || !official.startsWith("https://")) return null;
  try {
    const url = new URL(official);
    if (url.username || url.password) return null;
  } catch { return null; }
  const checked = new Date(verified);
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(verified) ||
      !Number.isFinite(+checked) || checked > now || checked.toISOString() !== verified.replace("Z", ".000Z")) return null;

  const free = /^(free|免费|0)$/i.test(fee);
  const money = /^(?:(?:[A-Z]{3,6}|\$|€|£|¥)\s*\d+(?:\.\d+)?|\d+(?:\.\d+)?\s+[A-Z]{3,6})$/;
  if (!free && (!money.test(fee) || !/[1-9]/.test(fee))) return null;
  if (filters.free === "1" && !free) return null;
  if (typeof filters.by === "string" && /^\d{4}-\d\d-\d\d$/.test(filters.by) &&
      deadline.toISOString().slice(0, 10) > filters.by) return null;

  // Only compare fixed USD prizes. Hourly rates, pools and other currencies are distinct.
  if (!/[1-9]/.test(reward)) return null;
  const minimum = Number(filters.min);
  if (minimum > 0) {
    const usd = reward.match(/^(?:(?:USD\s*|\$)(\d+(?:,\d{3})*(?:\.\d+)?)|(\d+(?:,\d{3})*(?:\.\d+)?)\s*USD)$/i);
    if (!usd || Number((usd[1] || usd[2]).replaceAll(",", "")) < minimum) return null;
  }
  return { official, checked, deadline, fee, free, reward };
}
