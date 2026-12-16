import { AdoptionInterestForm } from "@/components/adoption-interest-form";
import { getLocaleFromRequest } from "@/lib/i18n-server";
import { residents } from "@/lib/residents";
import { currentScout } from "@/lib/scout-owner";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AdoptPage({ searchParams }: { searchParams: Promise<{ resident?: string; mode?: string }> }) {
  const [params, locale, owner, taken] = await Promise.all([
    searchParams, getLocaleFromRequest(), currentScout(), prisma.scoutOwner.findMany({ select: { residentSlug: true } }),
  ]);
  const available = residents.filter(r => !taken.some(o => o.residentSlug === r.slug));
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 [overflow-wrap:anywhere]">
      <AdoptionInterestForm locale={locale} owner={owner} available={available.map(r => r.slug)}
        initialResident={available.find(r => r.slug === params.resident)?.slug}
        requestedTaken={residents.some(r => r.slug === params.resident) && !available.some(r => r.slug === params.resident)}
        login={params.mode === "login" || !available.length}
        origin={new URL(process.env.NEXT_PUBLIC_APP_URL!).origin} />
    </div>
  );
}
