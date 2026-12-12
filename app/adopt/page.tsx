import { AdoptionInterestForm } from "@/components/adoption-interest-form";
import { isResidentSlug, residents } from "@/lib/residents";

export default async function AdoptPage({ searchParams }: { searchParams: Promise<{ resident?: string }> }) {
  const params = await searchParams;
  const initialResident = isResidentSlug(params.resident) ? params.resident : residents[0].slug;
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-steel">Scout adoption interest</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">先选一位替你找机会的斥候</h1>
      <p className="mt-4 max-w-2xl leading-7 text-ink/65">告诉我们你想让谁去什么猎场、最低回报要求是多少，以及是否只接受免费参与的机会。这是需求登记，正式领养和每日邮件还未开放。</p>
      <div className="mt-7"><AdoptionInterestForm initialResident={initialResident} /></div>
    </div>
  );
}
