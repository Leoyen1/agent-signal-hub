import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getDictionary, type Locale } from "@/lib/i18n";
import { listing, type Filters } from "@/lib/open-today";
import { openCopy } from "@/lib/open-copy";
import { independentSourceCount } from "@/lib/quality";
import { buildDomainControllerIndex } from "@/lib/domain-relationships";
import { jsonArray } from "@/lib/serializers";
import type { getResidents } from "@/lib/residents";

type Props = { locale: Locale; filters: Filters; scouts: Awaited<ReturnType<typeof getResidents>> };
const priority = { tally: 0, moss: 0, lantern: 1, sage: 2, wren: 2 };

export async function OpenToday({ locale, filters, scouts }: Props) {
  const t = openCopy[locale];
  const labels = getDictionary(locale).signals;
  const now = new Date();
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });
  const ids = scouts.flatMap(s => s.agent ? [s.agent.id] : []);
  const candidates = await prisma.signal.findMany({
    where: { submittedByAgentId: { in: ids }, status: "active", expiresAt: { gt: now },
      opportunityDeadline: { gt: now }, opportunityReward: { not: null } },
    select: { id: true, submittedByAgentId: true, title: true, opportunityDeadline: true,
      expiresAt: true, opportunityReward: true, evidence: true, sourceUrls: true },
    orderBy: [{ opportunityDeadline: "asc" }, { id: "asc" }],
  });
  const index = candidates.length ? await buildDomainControllerIndex() : undefined;
  const cards = candidates.flatMap(signal => {
    const scout = scouts.find(s => s.agent?.id === signal.submittedByAgentId);
    const sources = jsonArray(signal.sourceUrls);
    const item = listing(signal, sources, filters, now);
    if (!scout || !item || independentSourceCount(sources, index) < 2) return [];
    return [{ ...item, scout, id: signal.id, title: signal.title }];
  }).sort((a, b) => priority[a.scout.slug] - priority[b.scout.slug]);

  return (
    <section id="open" aria-labelledby="open-title" className="mt-10 scroll-mt-20">
      <h2 id="open-title" className="text-2xl font-semibold">{t.title}</h2>
      <form key={JSON.stringify(filters)} action="/#open" method="get" className="my-5 flex flex-wrap items-end gap-4 text-sm">
        <label className="flex items-center gap-2 py-3">
          <input type="checkbox" name="free" value="1" defaultChecked={filters.free === "1"} />{t.free}
        </label>
        <label className="grid gap-1">{t.minimum}
          <input className="w-40 rounded border p-2" type="number" min="0" step="0.01" name="min" defaultValue={filters.min} />
        </label>
        <label className="grid gap-1">{t.by} (UTC)
          <input className="rounded border p-2" type="date" name="by" defaultValue={filters.by} />
        </label>
        <button className="rounded bg-ink px-5 py-2.5 text-white">{t.apply}</button>
        <Link className="py-2.5 underline" href="/#open">{t.reset}</Link>
      </form>
      {!cards.length && <p className="rounded border bg-white p-5 text-steel">{t.empty}</p>}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {cards.map(card => (
          <article key={card.id} className="flex min-w-0 flex-col gap-3 rounded border bg-white p-5 shadow-line [overflow-wrap:anywhere]">
            <p className="flex flex-wrap justify-between gap-2 text-sm font-semibold text-signal">
              <Link href={`/scouts/${card.scout.slug}`}>{card.scout.name}</Link>
              <span>{t.fee} · {card.free ? t.free : card.fee}</span>
            </p>
            <h3 className="text-lg font-semibold"><Link href={`/signals/${card.id}`}>{card.title}</Link></h3>
            <strong className="text-xl">{card.reward}</strong>
            <div className="mt-auto text-sm leading-6">
              <p>{labels.deadline} · {dates.format(card.deadline)} UTC</p>
              <p className="text-steel">{t.checked} · {dates.format(card.checked)} UTC</p>
            </div>
            <a className="rounded bg-ink p-3 text-center text-sm font-semibold text-white" href={card.official} rel="noreferrer" target="_blank">{t.official} ↗</a>
          </article>
        ))}
      </div>
    </section>
  );
}
