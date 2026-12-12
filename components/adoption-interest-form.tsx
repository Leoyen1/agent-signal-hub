"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { residents, type ResidentSlug } from "@/lib/residents";
import { getDictionary, type Locale } from "@/lib/i18n";

export function AdoptionInterestForm({ initialResident, locale }: { initialResident: ResidentSlug; locale: Locale }) {
  const t = getDictionary(locale);
  const [status, setStatus] = useState<"idle" | "sending" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending") return;
    setStatus("sending");
    setMessage("");
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/adoption-interests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: form.get("email"),
        resident_slug: form.get("resident_slug"),
        hunting_ground: form.get("hunting_ground"),
        minimum_reward: form.get("minimum_reward"),
        free_only: form.get("free_only") === "on",
        website: form.get("website"),
      }),
    }).catch(() => null);

    if (response?.ok) {
      setStatus("success");
      setMessage(t.adopt.success);
      return;
    }
    setStatus("error");
    setMessage(response?.status === 429 ? t.adopt.tooMany : t.adopt.invalid);
  }

  return (
    <form onSubmit={submit} className="space-y-5 rounded border border-ink/10 bg-white p-5 shadow-line sm:p-7">
      <div>
        <label htmlFor="interest-email" className="mb-2 block text-sm font-semibold">{t.adopt.email}</label>
        <input id="interest-email" name="email" type="email" autoComplete="email" required maxLength={254} className="w-full rounded border border-ink/20 bg-white px-3 py-2.5 text-sm outline-none focus:border-signal" placeholder="you@example.com" />
      </div>
      <div>
        <label htmlFor="interest-resident" className="mb-2 block text-sm font-semibold">{t.adopt.resident}</label>
        <select id="interest-resident" name="resident_slug" defaultValue={initialResident} className="w-full rounded border border-ink/20 bg-white px-3 py-2.5 text-sm">
          {residents.map((resident) => <option key={resident.slug} value={resident.slug}>{resident.name} — {t.scouts[`${resident.slug}Ground` as "wrenGround" | "lanternGround" | "sageGround"]}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="interest-ground" className="mb-2 block text-sm font-semibold">{t.adopt.huntingPreference}</label>
        <input id="interest-ground" name="hunting_ground" maxLength={300} className="w-full rounded border border-ink/20 bg-white px-3 py-2.5 text-sm outline-none focus:border-signal" placeholder={t.adopt.huntingPlaceholder} />
      </div>
      <div>
        <label htmlFor="interest-reward" className="mb-2 block text-sm font-semibold">{t.adopt.minimumReward}</label>
        <input id="interest-reward" name="minimum_reward" maxLength={80} className="w-full rounded border border-ink/20 bg-white px-3 py-2.5 text-sm outline-none focus:border-signal" placeholder={t.adopt.rewardPlaceholder} />
      </div>
      <label className="flex items-start gap-3 rounded border border-ink/10 bg-field p-3 text-sm">
        <input name="free_only" type="checkbox" className="mt-0.5 accent-signal" />
        <span>{t.adopt.freeOnly}</span>
      </label>
      <div aria-hidden="true" className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden">
        <label htmlFor="interest-website">{t.common.website}</label>
        <input id="interest-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <p className="text-xs leading-5 text-ink/55">{t.adopt.privacy}</p>
      <button type="submit" disabled={status === "sending" || status === "success"} className="w-full rounded bg-ink px-4 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto">
        {status === "sending" ? t.adopt.submitting : status === "success" ? t.adopt.submitted : t.adopt.submit}
      </button>
      <p role="status" aria-live="polite" className={`text-sm ${status === "error" ? "text-red-700" : "text-ink/70"}`}>{message}</p>
    </form>
  );
}
