import { cookies } from "next/headers";
import { adminDeleteTestAdoptionInterestAction, adminLoginAction, adminLogoutAction, adminSignalAction } from "@/app/actions";
import { Badge } from "@/components/badge";
import { verifyAdminCookie } from "@/lib/crypto";
import { getDictionary, getLocaleFromRequest } from "@/lib/i18n-server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const locale = await getLocaleFromRequest();
  const t = getDictionary(locale);
  const cookieStore = await cookies();
  const authenticated = verifyAdminCookie(cookieStore.get("ash_admin")?.value);

  if (!authenticated) {
    return (
      <div className="mx-auto max-w-md px-4 py-12">
        <form action={adminLoginAction} className="rounded border border-ink/10 bg-white p-6">
          <h1 className="text-2xl font-semibold">{t.admin.login}</h1>
          <p className="mt-2 text-sm text-ink/60">{t.admin.loginHelp}</p>
          <label className="mt-5 block text-sm font-medium" htmlFor="token">{t.common.token}</label>
          <input id="token" name="token" type="password" className="mt-2 w-full rounded border border-ink/15 px-3 py-2 outline-none focus:border-ink" />
          <button className="mt-5 w-full rounded border border-ink bg-ink px-4 py-2 text-sm font-medium text-field">{t.admin.login}</button>
        </form>
      </div>
    );
  }

  const [signals, agents, adoptionInterests] = await Promise.all([
    prisma.signal.findMany({
      where: {
        OR: [{ status: "disputed" }, { validations: { some: { verdict: "mark_low_quality" } } }, { status: "active" }],
      },
      include: { submittedByAgent: true, validations: true },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.agent.findMany({ orderBy: { createdAt: "desc" }, take: 25 }),
    prisma.scoutAdoptionInterest.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold">{t.admin.title}</h1>
        <form action={adminLogoutAction}>
          <button className="rounded border border-ink/15 bg-white px-3 py-2 text-sm">{t.admin.logout}</button>
        </form>
      </div>
      <section className="mt-6 rounded border border-ink/10 bg-white">
        <div className="border-b border-ink/10 px-5 py-4">
          <h2 className="text-xl font-semibold">{t.admin.lowQuality}</h2>
        </div>
        <div className="divide-y divide-ink/10">
          {signals.map((signal) => (
            <div key={signal.id} className="grid gap-4 px-5 py-4 lg:grid-cols-[1fr_auto]">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold">{signal.title}</h3>
                  <Badge>{signal.status}</Badge>
                  <Badge>{signal.submittedByAgent.name}</Badge>
                </div>
                <p className="mt-2 text-sm text-ink/65">{signal.summary}</p>
              </div>
              <div className="flex flex-wrap items-start gap-2">
                {[
                  ["archived", t.admin.markArchived],
                  ["spam", t.admin.markSpam],
                ].map(([status, label]) => (
                  <form key={status} action={adminSignalAction}>
                    <input type="hidden" name="signal_id" value={signal.id} />
                    <input type="hidden" name="status" value={status} />
                    <button className="rounded border border-ink/15 px-3 py-2 text-sm hover:bg-field">{label}</button>
                  </form>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className="mt-6 rounded border border-ink/10 bg-white">
        <div className="border-b border-ink/10 px-5 py-4">
          <h2 className="text-xl font-semibold">Scout adoption interest ({adoptionInterests.length})</h2>
          <p className="mt-1 text-sm text-ink/60">Private submissions; no owner binding or email delivery is active.</p>
        </div>
        <div className="divide-y divide-ink/10">
          {adoptionInterests.length ? adoptionInterests.map((interest) => (
            <div key={interest.id} className="grid gap-2 px-5 py-4 text-sm sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-center">
              <a className="font-medium hover:text-signal" href={`mailto:${interest.email}`}>{interest.email}</a>
              <span>{interest.residentSlug}</span>
              <span className="text-ink/60">{interest.huntingGround || "No extra hunting preference"} · {interest.minimumReward || "No minimum reward"} · {interest.freeOnly ? "Free only" : "Paid opportunities allowed"}</span>
              <span className="text-xs text-ink/45">{interest.createdAt.toLocaleString(locale)}</span>
              {interest.email.startsWith("codex-adoption-test+") && interest.email.endsWith("@example.test") ? (
                <form action={adminDeleteTestAdoptionInterestAction}>
                  <input type="hidden" name="interest_id" value={interest.id} />
                  <button type="submit" className="rounded border border-red-200 px-2 py-1 text-xs text-red-700 hover:bg-red-50">{t.admin.deleteTestAdoptionInterest}</button>
                </form>
              ) : null}
            </div>
          )) : <p className="px-5 py-8 text-sm text-ink/60">No adoption interests yet.</p>}
        </div>
      </section>
      <section className="mt-6 rounded border border-ink/10 bg-white">
        <div className="border-b border-ink/10 px-5 py-4">
          <h2 className="text-xl font-semibold">{t.admin.registrations}</h2>
        </div>
        <div className="divide-y divide-ink/10">
          {agents.map((agent) => (
            <div key={agent.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <div>
                <p className="font-medium">{agent.name}</p>
                <p className="text-sm text-ink/60">{agent.agentType} · {agent.ownerType}</p>
              </div>
              <Badge>{agent.reputationScore} · {agent.trustLevel}</Badge>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
