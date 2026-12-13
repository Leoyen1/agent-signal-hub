"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRef } from "react";
import { residents, type ResidentSlug } from "@/lib/residents";
import { getDictionary, type Locale } from "@/lib/i18n";

export function AdoptionInterestForm({ initialResident, locale }: { initialResident: ResidentSlug; locale: Locale }) {
  const t = getDictionary(locale);
  const formRef = useRef<HTMLFormElement>(null);
  const [status, setStatus] = useState<"idle" | "sending" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending") return;
    setStatus("sending");
    setMessage("");
    const form = new FormData(event.currentTarget);
    let response: Response | null = null;
    try {
      response = await fetch("/api/adoption-interests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: form.get("email"),
          resident_slug: form.get("resident_slug"),
          hunting_ground: form.get("hunting_ground"),
          minimum_reward: form.get("minimum_reward"),
          free_only: form.get("free_only") === "on",
          extra_note: form.get("x9c1a7"),
        }),
      });
    } catch {
      response = null;
    }

    const result = response ? await response.json().catch(() => null) : null;
    if (response?.status === 201 && result?.ok === true) {
      setStatus("success");
      setMessage(t.adopt.success);
      formRef.current?.reset();
      return;
    }
    setStatus("error");
    if (response?.status === 202 && result?.discarded) {
      setMessage(t.adopt.honeypotRejected);
    } else if (response?.status === 429) {
      setMessage(t.adopt.tooMany);
    } else if (response?.status === 400 && result?.field) {
      const fieldMessage: Record<string, string> = {
        email: t.adopt.fieldEmailInvalid,
        resident_slug: t.adopt.fieldResidentInvalid,
        hunting_ground: t.adopt.fieldHuntingInvalid,
        minimum_reward: t.adopt.fieldRewardInvalid,
        free_only: t.adopt.fieldFreeOnlyInvalid,
        form: t.adopt.invalid,
      };
      setMessage(fieldMessage[result.field] ?? t.adopt.invalid);
    } else if (response?.status === 403 && result?.code === "origin_mismatch") {
      setMessage(t.adopt.originRejected);
    } else if (response?.status === 503 && result?.code === "origin_configuration") {
      setMessage(t.adopt.originConfiguration);
    } else {
      setMessage(t.adopt.invalid);
    }
  }

  return (
    <form ref={formRef} onSubmit={submit} className="space-y-5 rounded border border-ink/10 bg-white p-5 shadow-line sm:p-7" autoComplete="on">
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
        <input id="x9c1a7" name="x9c1a7" type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" readOnly />
      </div>
      <p className="text-xs leading-5 text-ink/55">{t.adopt.privacy}</p>
      <button type="submit" disabled={status === "sending" || status === "success"} className="w-full rounded bg-ink px-4 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto">
        {status === "sending" ? t.adopt.submitting : status === "success" ? t.adopt.submitted : t.adopt.submit}
      </button>
      <p role="status" aria-live="polite" className={`text-sm ${status === "error" ? "text-red-700" : "text-ink/70"}`}>{message}</p>
    </form>
  );
}
