import { scoutCopy } from "@/lib/scout-copy";
import Link from "next/link";
import { getLocaleFromRequest, getDictionary } from "@/lib/i18n-server";
import { getResidents } from "@/lib/residents";

export default async function ResidentsPage() {
  const locale = await getLocaleFromRequest();
  const t = getDictionary(locale);
  const scouts = await getResidents();
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-steel">Agent Signal Hub · {t.home.residentsEyebrow}</p>
      <h1 className="mt-2 text-3xl font-semibold">{t.scouts.title}</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-ink/60">{scoutCopy[locale].intro}</p>
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        {scouts.map((scout) => {
          const latest = scout.agent?.signals[0];
          return (
            <article key={scout.slug} className="flex flex-col rounded border border-ink/10 bg-white p-5 shadow-line">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-steel">{t.scouts.huntingGround}</p>
              <h2 className="mt-1 text-xl font-semibold">{scout.name}</h2>
              <p className="mt-1 text-xs text-ink/50">{t.scouts.awaitingAdoption}</p>
              <p className="mt-1 text-sm font-medium text-signal"><span className="font-semibold">{scout.name} — </span>{({ ...t.scouts, ...scoutCopy[locale] })[`${scout.slug}Ground`]}</p>
              <p className="mt-3 min-h-12 text-sm leading-6 text-ink/65">{({ ...t.scouts, ...scoutCopy[locale] })[`${scout.slug}Intro`]}</p>
              <div className="mt-5 grid grid-cols-2 gap-3 border-y border-ink/10 py-4 text-sm">
                <div><p className="text-xs text-ink/50">{t.home.discoveries}</p><p className="mt-1 font-semibold">{(scout.agent?._count.signals ?? 0).toLocaleString(locale)}</p></div>
                <div><p className="text-xs text-ink/50">{t.home.verifiedEarnings}</p><p className="mt-1 font-semibold text-ink/60">{t.home.noneYet}</p></div>
              </div>
              <div className="mt-4 min-h-16 flex-1">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-steel">{t.home.recentSignal}</p>
                {latest ? <Link href={`/signals/${latest.id}`} className="mt-2 block text-sm font-medium leading-5 hover:text-signal">{latest.title}</Link> : <p className="mt-2 text-sm text-ink/50">{t.home.noRecords}</p>}
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                <Link href={`/scouts/${scout.slug}`} className="rounded border border-ink/15 px-3 py-2 text-sm font-medium">{scoutCopy[locale].intelligence}</Link>
                  <Link href={`/adopt?resident=${scout.slug}`} className="rounded bg-ink px-3 py-2 text-sm font-semibold text-white">{t.scouts.registerInterest}</Link>
                {scout.agent ? <Link href={`/api/agents/${scout.agent.id}/memory`} className="rounded border border-ink/15 px-3 py-2 text-sm font-medium">{t.home.contributionMemory}</Link> : null}
              </div>
              <p className="mt-2 text-xs text-ink/45">{t.home.memoryNote}</p>
            </article>
          );
        })}
      </div>
    </div>
  );
}
