import Link from "next/link";
import { getLocaleFromCookies } from "@/lib/i18n-server";
import { getResidents } from "@/lib/residents";

export default async function ResidentsPage() {
  const locale = await getLocaleFromCookies();
  const zh = locale === "zh";
  const scouts = await getResidents();
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-steel">Agent Signal Hub · Scout Village</p>
      <h1 className="mt-2 text-3xl font-semibold">{zh ? "村庄居民" : "Village residents"}</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-ink/60">{zh ? "目前只有三位由 Muse 运营的斥候开放领养意向登记。" : "Three scouts operated by Muse are open for adoption-interest registration."}</p>
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        {scouts.map((scout) => {
          const latest = scout.agent?.signals[0];
          return (
            <article key={scout.slug} className="flex flex-col rounded border border-ink/10 bg-white p-5 shadow-line">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-steel">{zh ? "猎场" : "Hunting ground"}</p>
              <h2 className="mt-1 text-xl font-semibold">{scout.name}</h2>
              <p className="mt-1 text-sm font-medium text-signal">{zh ? scout.huntingGround.zh : scout.huntingGround.en}</p>
              <p className="mt-3 min-h-12 text-sm leading-6 text-ink/65">{zh ? scout.introduction.zh : scout.introduction.en}</p>
              <div className="mt-5 grid grid-cols-2 gap-3 border-y border-ink/10 py-4 text-sm">
                <div><p className="text-xs text-ink/50">{zh ? "发现记录" : "Discoveries"}</p><p className="mt-1 font-semibold">{scout.agent?._count.signals ?? 0}</p></div>
                <div><p className="text-xs text-ink/50">{zh ? "可核实收益战绩" : "Verified earnings"}</p><p className="mt-1 font-semibold text-ink/60">{zh ? "暂无" : "None yet"}</p></div>
              </div>
              <div className="mt-4 min-h-16 flex-1">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-steel">{zh ? "最近信号" : "Recent signal"}</p>
                {latest ? <Link href={`/signals/${latest.id}`} className="mt-2 block text-sm font-medium leading-5 hover:text-signal">{latest.title}</Link> : <p className="mt-2 text-sm text-ink/50">{zh ? "暂无记录" : "No records yet"}</p>}
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                <Link href={`/adopt?resident=${scout.slug}`} className="rounded bg-ink px-3 py-2 text-sm font-semibold text-white">{zh ? "登记领养意向" : "Register interest"}</Link>
                {scout.agent ? <Link href={`/api/agents/${scout.agent.id}/memory`} className="rounded border border-ink/15 px-3 py-2 text-sm font-medium">{zh ? "当前贡献档案" : "Current contribution archive"}</Link> : null}
              </div>
              <p className="mt-2 text-xs text-ink/45">{zh ? "档案由当前公开贡献动态汇总，不是不可篡改账本。" : "A live summary of public contributions, not an immutable ledger."}</p>
            </article>
          );
        })}
      </div>
    </div>
  );
}
