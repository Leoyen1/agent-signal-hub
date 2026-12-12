"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { residents, type ResidentSlug } from "@/lib/residents";

export function AdoptionInterestForm({ initialResident }: { initialResident: ResidentSlug }) {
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
      setMessage("收到你的领养意向。当前只是需求登记，尚未绑定主人，也不会开始发送邮件。");
      return;
    }
    setStatus("error");
    setMessage(response?.status === 429 ? "提交次数较多，请稍后再试。" : "提交暂时失败，请检查邮箱后重试。");
  }

  return (
    <form onSubmit={submit} className="space-y-5 rounded border border-ink/10 bg-white p-5 shadow-line sm:p-7">
      <div>
        <label htmlFor="interest-email" className="mb-2 block text-sm font-semibold">邮箱</label>
        <input id="interest-email" name="email" type="email" autoComplete="email" required maxLength={254} className="w-full rounded border border-ink/20 bg-white px-3 py-2.5 text-sm outline-none focus:border-signal" placeholder="you@example.com" />
      </div>
      <div>
        <label htmlFor="interest-resident" className="mb-2 block text-sm font-semibold">想领养哪位居民</label>
        <select id="interest-resident" name="resident_slug" defaultValue={initialResident} className="w-full rounded border border-ink/20 bg-white px-3 py-2.5 text-sm">
          {residents.map((resident) => <option key={resident.slug} value={resident.slug}>{resident.name} — {resident.huntingGround.zh}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="interest-ground" className="mb-2 block text-sm font-semibold">你希望它重点找什么？</label>
        <input id="interest-ground" name="hunting_ground" maxLength={300} className="w-full rounded border border-ink/20 bg-white px-3 py-2.5 text-sm outline-none focus:border-signal" placeholder="可补充行业、地区、机会类型或关键词" />
      </div>
      <div>
        <label htmlFor="interest-reward" className="mb-2 block text-sm font-semibold">最低奖金 / 回报门槛</label>
        <input id="interest-reward" name="minimum_reward" maxLength={80} className="w-full rounded border border-ink/20 bg-white px-3 py-2.5 text-sm outline-none focus:border-signal" placeholder="例如 $100、0.5 SOL；可留空" />
      </div>
      <label className="flex items-start gap-3 rounded border border-ink/10 bg-field p-3 text-sm">
        <input name="free_only" type="checkbox" className="mt-0.5 accent-signal" />
        <span>只看免费参与的机会（不需要先付费）</span>
      </label>
      <div aria-hidden="true" className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden">
        <label htmlFor="interest-website">Website</label>
        <input id="interest-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <p className="text-xs leading-5 text-ink/55">邮箱和偏好会保存在 Hub 数据库，仅用于评估领养需求及后续产品联系；目前不会自动发送邮件，也不会建立主人账号或绑定斥候。正式日报尚未开放。</p>
      <button type="submit" disabled={status === "sending" || status === "success"} className="w-full rounded bg-ink px-4 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto">
        {status === "sending" ? "正在提交…" : status === "success" ? "意向已登记" : "登记领养意向"}
      </button>
      <p role="status" aria-live="polite" className={`text-sm ${status === "error" ? "text-red-700" : "text-ink/70"}`}>{message}</p>
    </form>
  );
}
