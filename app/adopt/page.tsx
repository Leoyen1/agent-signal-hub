import { openCopy } from "@/lib/open-copy";
import { AdoptionInterestForm } from "@/components/adoption-interest-form";
import { getDictionary, getLocaleFromRequest } from "@/lib/i18n-server";
import { isResidentSlug, residents } from "@/lib/residents";

export default async function AdoptPage({ searchParams }: { searchParams: Promise<{ resident?: string }> }) {
  const params = await searchParams;
  const locale = await getLocaleFromRequest();
  const t = getDictionary(locale);
  const initialResident = isResidentSlug(params.resident) ? params.resident : residents[0].slug;
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-steel">{t.adopt.eyebrow}</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{t.adopt.title}</h1>
      <p className="mt-4 max-w-2xl leading-7 text-ink/65">{t.adopt.description}</p>
      <p className="mt-3 text-sm leading-6 text-steel">{openCopy[locale].note}</p>
      <div className="mt-7"><AdoptionInterestForm initialResident={initialResident} locale={locale} /></div>
    </div>
  );
}
