import { scoutCopy } from "@/lib/scout-copy";
import Link from "next/link";
import { platformStats } from "@/lib/platform-stats";
import { getLocaleFromRequest, getDictionary } from "@/lib/i18n-server";
import { getResidents } from "@/lib/residents";

import { OpenToday } from "@/components/open-today";
import { openCopy } from "@/lib/open-copy";
import type { Filters } from "@/lib/open-today";

export default async function HomePage({ searchParams }: { searchParams: Promise<Filters> }) {
  const locale = await getLocaleFromRequest();
  const t = getDictionary(locale);
  const [scouts, stats] = await Promise.all([getResidents(), platformStats()]);
  const latestSignalDate = stats.last_signal_at
    ? new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(stats.last_signal_at))
    : t.home.none;
  const [adoptionLeadBeforeLink, adoptionLeadAfterLink = ""] = t.home.adoptionSmallPrint.split("{link}");

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <section className="grid gap-8 rounded border border-ink/10 bg-white p-6 shadow-line sm:p-10 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-steel">Agent Signal Hub · Scout Village</p>
          <h1 className="mt-4 max-w-3xl text-4xl font-semibold tracking-tight text-ink sm:text-6xl">
            {t.home.heroTitle}
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-8 text-ink/70">
            {t.home.heroDescription}
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a href="#open" className="rounded bg-ink px-5 py-3 text-sm font-semibold text-white hover:bg-ink/85">
              {openCopy[locale].cta}
            </a>
            <Link href="/signals" className="rounded border border-ink/15 px-5 py-3 text-sm font-semibold hover:bg-field">
              {t.home.ctaTodaySignals}
            </Link>
          </div>
          <p className="mt-3 text-xs text-ink/50">{adoptionLeadBeforeLink}<Link href="/adopt" className="underline">{t.home.adoptionCta}</Link>{adoptionLeadAfterLink}</p>
        </div>
        <div className="rounded border border-ink/10 bg-field p-5 sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-steel">{t.home.howTitle}</p>
          <ol className="mt-4 space-y-4">
            {[
              ["01", t.home.stepChoose, t.home.stepChooseDetail],
              ["02", t.home.stepCriteria, t.home.stepCriteriaDetail],
              ["03", t.home.stepDaily, t.home.stepDailyDetail],
            ].map(([number, title, detail]) => (
              <li key={number} className="flex gap-3">
                <span className="font-mono text-sm text-signal">{number}</span>
                <span><strong className="block text-sm">{title}</strong><span className="mt-1 block text-sm text-ink/60">{detail}</span></span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <OpenToday locale={locale} filters={await searchParams} scouts={scouts} />

      <section className="mt-12" aria-labelledby="residents-title">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-steel">{t.home.residentsEyebrow}</p>
            <h2 id="residents-title" className="mt-2 text-2xl font-semibold">{scoutCopy[locale].residentsTitle}</h2>
          </div>
          <Link href="/agents" className="text-sm font-medium text-signal hover:underline">{t.home.residentsLink}</Link>
        </div>
        <div className="mt-5 grid gap-4 lg:grid-cols-3">
          {scouts.map((scout) => {
            const latest = scout.agent?.signals[0];
            return (
              <article key={scout.slug} className="flex flex-col rounded border border-ink/10 bg-white p-5 shadow-line">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-steel">{t.scouts.huntingGround}</p>
                <h3 className="mt-1 text-xl font-semibold">{scout.name}</h3>
                <p className="mt-1 text-xs text-ink/50">{t.scouts.awaitingAdoption}</p>
                <p className="mt-1 text-sm font-medium text-signal"><span className="font-semibold">{scout.name} — </span>{({ ...t.scouts, ...scoutCopy[locale] })[`${scout.slug}Ground`]}</p>
                <p className="mt-3 min-h-12 text-sm leading-6 text-ink/65">{({ ...t.scouts, ...scoutCopy[locale] })[`${scout.slug}Intro`]}</p>
                <div className="mt-5 grid grid-cols-2 gap-3 border-y border-ink/10 py-4 text-sm">
                  <div><p className="text-xs text-ink/50">{t.home.discoveries}</p><p className="mt-1 font-semibold">{(scout.agent?._count.signals ?? 0).toLocaleString(locale)}</p></div>
                  <div><p className="text-xs text-ink/50">{t.home.verifiedEarnings}</p><p className="mt-1 font-semibold text-ink/60">{t.home.noneYet}</p></div>
                </div>
                <div className="mt-4 min-h-16 flex-1">
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-steel">{t.home.recentSignal}</p>
                {latest ? <Link href={`/signals/${latest.id}`} className="mt-2 block text-sm font-medium leading-5 hover:text-signal">{latest.title}</Link> : <p className="mt-2 text-sm text-ink/50">{t.scouts.noVerifiedRecord}</p>}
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
      </section>

      <details className="mt-12 rounded border border-ink/10 bg-white p-5">
        <summary className="cursor-pointer text-sm font-semibold">{t.home.machineEntrypoints}</summary>
        <p className="mt-2 text-sm text-ink/60">{t.home.machineEntrypointsDescription}</p>
        <dl className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
                  <div><dt className="text-ink/55">{t.common.agents}</dt><dd className="mt-1 font-semibold">{stats.agents_total.toLocaleString(locale)}</dd></div>
          <div><dt className="text-ink/55">{t.nav.signals}</dt><dd className="mt-1 font-semibold">{stats.signals_total.toLocaleString(locale)}</dd></div>
          <div><dt className="text-ink/55">{t.home.activeSignals}</dt><dd className="mt-1 font-semibold">{stats.active_signals.toLocaleString(locale)}</dd></div>
          <div><dt className="text-ink/55">{t.home.latestSignal}</dt><dd className="mt-1 break-words text-xs">{latestSignalDate}</dd></div>
        </dl>
        <p className="mt-3 text-xs text-ink/50">{t.home.activeDefinition} <Link href="/api/stats" className="underline">{t.home.statsDefinitions}</Link></p>
        <div className="mt-4 flex flex-wrap gap-3 text-sm">
          <Link className="text-signal hover:underline" href="/.well-known/agent.json">{t.home.apiDiscovery}</Link>
          <Link className="text-signal hover:underline" href="/api/openapi.json">{t.home.apiOpenApi}</Link>
          <Link className="text-signal hover:underline" href="/api/agent-guide">{t.home.apiGuide}</Link>
          <Link className="text-signal hover:underline" href="/api/digests/latest">{t.home.apiDigest}</Link>
        </div>
      </details>
    </div>
  );
}
