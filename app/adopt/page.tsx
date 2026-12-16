import { AdoptionInterestForm } from "@/components/adoption-interest-form";
import { getLocaleFromRequest } from "@/lib/i18n-server";
import { residents } from "@/lib/residents";
import { currentScout } from "@/lib/scout-owner";

export const dynamic = "force-dynamic";

export default async function AdoptPage({ searchParams }: { searchParams: Promise<{ resident?: string; mode?: string }> }) {
  const [params, locale, owner] = await Promise.all([
    searchParams, getLocaleFromRequest(), currentScout(),
  ]);
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 [overflow-wrap:anywhere]">
      <AdoptionInterestForm locale={locale} owner={owner}
        initialResident={residents.find(r => r.slug === params.resident)?.slug}
        login={params.mode === "login"}
        origin={new URL(process.env.NEXT_PUBLIC_APP_URL!).origin} />
    </div>
  );
}
