"use client";

import { useRouter } from "next/navigation";

import { scoutCopy } from "@/lib/scout-copy";
import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { residents, type ResidentSlug } from "@/lib/resident-directory";
import { getDictionary, type Locale } from "@/lib/i18n";

import { accountCopy } from "@/lib/account-copy";
import { openCopy } from "@/lib/open-copy";
import type { currentScout } from "@/lib/scout-owner";

type Props = {
  owner: Awaited<ReturnType<typeof currentScout>>;
  initialResident?: ResidentSlug;
  origin: string;
  login: boolean;
  locale: Locale;
};

export function AdoptionInterestForm({ owner, initialResident, origin, login, locale }: Props) {
  const router = useRouter();
  const t = getDictionary(locale);
  const a = accountCopy[locale];
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const action = owner ? "save" : login ? "login" : "register";
  const title = owner ? a.mine : login ? a.login : t.adopt.title;
  const errors: Record<string, string> = {
    password: a.hint, email: t.adopt.fieldEmailInvalid, registered: a.registered,
    credentials: a.invalid, expired: a.expired, origin_mismatch: t.adopt.originRejected,
    origin_configuration: t.adopt.originConfiguration, resident_slug: t.adopt.fieldResidentInvalid,
    hunting_ground: t.adopt.fieldHuntingInvalid, minimum_reward: t.adopt.fieldRewardInvalid,
  };

  async function send(mode: string, form = new FormData()) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(mode === "register" ? "/api/adoption-interests" : "/api/scout-account", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...Object.fromEntries(form), action: mode, free_only: form.has("free_only"), extra_note: form.get("x9c1a7") ?? "" }),
      });
      const result = await response.json();
      if (response.ok && result.ok) {
        if (mode === "save") {
          setMessage(a.saved);
          router.refresh();
        }
        else window.location.replace("/adopt");
      } else if (response.status === 429) setMessage(t.adopt.tooMany);
      else if (result.discarded) setMessage(t.adopt.honeypotRejected);
      else setMessage(errors[result.field ?? result.code] ?? a.error);
    } catch { setMessage(a.error); }
    finally { setBusy(false); }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(action, new FormData(event.currentTarget));
  }

  function receipt(confirmation: NonNullable<Props["owner"]>) {
    const scout = residents.find(({ slug }) => slug === confirmation.scout);
    const copy = scoutCopy[locale];
    const instructions = copy.agentInstructions
      .replace("{api}", origin + "/api/scouts/" + confirmation.scout + "/opportunities")
      .replace("{mcp}", origin + "/api/mcp")
      .replace("{slug}", confirmation.scout)
      .replace("{name}", scout?.name ?? confirmation.scout);
    return (
      <section aria-live="polite" className="space-y-4 rounded border border-ink/15 bg-white p-6 shadow-line">
        <h2 className="text-2xl font-semibold">{copy.confirmation}</h2>
        <p>{copy.registrantNumber.replace("{number}", confirmation.number.toLocaleString(locale))}</p>
        <p><strong>{scout?.name}</strong> · {({ ...t.scouts, ...scoutCopy[locale] })[`${confirmation.scout as ResidentSlug}Ground`]}</p>
        <p>{a.count.replace("{count}", confirmation.count.toLocaleString(locale))}</p>
        <p>{copy.webInstructions}</p>
        <div className="flex flex-wrap gap-4">
          <Link href={"/scouts/" + confirmation.scout} className="underline">{copy.intelligence}</Link>
          <Link href="/digest" className="underline">{copy.openDigest}</Link>
        </div>
        <textarea readOnly value={instructions} aria-label={copy.copy} rows={5} className="w-full rounded border border-ink/15 p-3 text-sm" onFocus={(event) => event.currentTarget.select()} />
        <button type="button" className="rounded bg-ink px-4 py-2 text-white" onClick={() => void navigator.clipboard.writeText(instructions).catch(() => undefined)}>{copy.copy}</button>
      </section>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold">{title}</h1>
        {owner ? <button disabled={busy} onClick={() => void send("logout")} className="underline">{a.logout}</button>
          : <a className="underline" href={login ? "/adopt" : "/adopt?mode=login"}>{login ? a.register : a.login}</a>}
      </div>
      {owner && receipt(owner)}
      {action !== "login" && <p>{t.adopt.description}</p>}
      {action !== "login" && <p className="text-sm text-steel">{openCopy[locale].note}</p>}
      <form method="post" onSubmit={submit} className="space-y-5 rounded border bg-white p-5 shadow-line">
        {!owner && <>
          <label className="block text-sm font-semibold">{t.adopt.email}
            <input name="email" type="email" autoComplete="username" required maxLength={254} className="mt-2 w-full rounded border p-3" />
          </label>
          <label className="block text-sm font-semibold">{a.password}
            <input name="password" type="password" required minLength={12} maxLength={72} autoComplete={login ? "current-password" : "new-password"} className="mt-2 w-full rounded border p-3" />
          </label>
          <p className="text-sm text-steel">{a.hint}</p>
        </>}
        {action !== "login" && (
      <div>
        <label htmlFor="interest-resident" className="mb-2 block text-sm font-semibold">{t.adopt.resident}</label>
        <select id="interest-resident" name="resident_slug" defaultValue={owner?.scout ?? initialResident} className="w-full rounded border border-ink/20 bg-white px-3 py-2.5 text-sm">
          {residents.map((resident) => <option key={resident.slug} value={resident.slug}>{resident.name} — {({ ...t.scouts, ...scoutCopy[locale] })[`${resident.slug}Ground`]}</option>)}
        </select>
      </div>
        )}
        {action !== "login" && <>
      <div>
        <label htmlFor="interest-ground" className="mb-2 block text-sm font-semibold">{t.adopt.huntingPreference}</label>
        <input id="interest-ground" name="hunting_ground" defaultValue={owner?.ground} maxLength={300} className="w-full rounded border border-ink/20 bg-white px-3 py-2.5 text-sm outline-none focus:border-signal" placeholder={t.adopt.huntingPlaceholder} />
      </div>
      <div>
        <label htmlFor="interest-reward" className="mb-2 block text-sm font-semibold">{t.adopt.minimumReward}</label>
        <input id="interest-reward" name="minimum_reward" defaultValue={owner?.reward} maxLength={80} className="w-full rounded border border-ink/20 bg-white px-3 py-2.5 text-sm outline-none focus:border-signal" placeholder={t.adopt.rewardPlaceholder} />
      </div>
      <label className="flex items-start gap-3 rounded border border-ink/10 bg-field p-3 text-sm">
        <input name="free_only" defaultChecked={owner?.free} type="checkbox" className="mt-0.5 accent-signal" />
        <span>{t.adopt.freeOnly}</span>
      </label>
      <div aria-hidden="true" className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden">
        <input id="x9c1a7" name="x9c1a7" type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" readOnly />
      </div>
        </>}
        <button type="submit" disabled={busy} className="rounded bg-ink px-4 py-3 text-sm font-semibold text-white disabled:opacity-60">{a[action]}</button>
        <p role="status" className="text-sm">{message}</p>
        {message === a.expired && <a href="/adopt?mode=login" className="underline">{a.login}</a>}
      </form>
    </div>
  );
}
