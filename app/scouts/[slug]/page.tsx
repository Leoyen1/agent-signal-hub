import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocaleFromRequest, getDictionary } from "@/lib/i18n-server";
import { isResidentSlug } from "@/lib/resident-directory";
import { getScoutOpportunities } from "@/lib/scout-opportunities";
import { scoutCopy } from "@/lib/scout-copy";

export default async function ScoutPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!isResidentSlug(slug)) notFound();
  const [locale, { scout, opportunities }] = await Promise.all([getLocaleFromRequest(), getScoutOpportunities(slug)]);
  const t = getDictionary(locale);
  const copy = { ...t.scouts, ...scoutCopy[locale] };
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Shanghai" });
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10">
      <header className="space-y-2">
        <Link href="/agents" className="text-sm underline">{t.scouts.title}</Link>
        <h1 className="text-3xl font-semibold">{scout.name}</h1>
        <p><strong>{t.scouts.huntingGround}</strong> · {copy[`${slug}Ground`]}</p>
        <p>{copy[`${slug}Intro`]}</p>
        <p className="flex flex-wrap gap-4">
          {scout.agent_id && <Link href={`/api/agents/${scout.agent_id}/memory`} className="underline">{t.home.contributionMemory}</Link>}
          <Link href={`/adopt?resident=${slug}`} className="underline">{t.scouts.registerInterest}</Link>
        </p>
      </header>
      <h2 className="text-xl font-semibold">{copy.recent}</h2>
      {opportunities.length === 0 && <p>{copy.empty}</p>}
      {opportunities.map((item) => (
        <article key={item.id} className="space-y-3 rounded border border-ink/15 bg-white p-5">
          <time dateTime={item.published_at} className="text-sm text-ink/65">{date.format(new Date(item.published_at))}</time>
          <h3 className="text-lg font-semibold"><Link href={`/signals/${item.id}`} className="underline">{item.title}</Link></h3>
          <p>{item.summary}</p>
          <dl className="grid grid-cols-2 gap-2 text-sm">
            <dt>{t.signals.reward}</dt><dd>{item.reward ?? t.signals.unknown}</dd>
            <dt>{t.signals.deadline}</dt><dd>{item.deadline ? date.format(new Date(item.deadline)) : t.signals.unknown}</dd>
            <dt>{t.signals.eligibility}</dt><dd>{item.eligibility ?? t.signals.unknown}</dd>
            <dt>{copy.freeEntry}</dt><dd>{item.free_entry === null ? t.signals.unknown : item.free_entry ? t.common.yes : copy.notFree}</dd>
            <dt>{t.signals.risk}</dt><dd>{item.risk ?? t.signals.unknown}</dd>
          </dl>
          <ul className="flex flex-wrap gap-3 text-sm">
            {item.sources.map((url, index) => <li key={`${url}-${index}`}><a href={url} className="underline" rel="noreferrer">{t.common.sources} {index + 1}</a></li>)}
          </ul>
        </article>
      ))}
    </div>
  );
}
