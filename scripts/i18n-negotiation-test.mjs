import assert from "node:assert/strict";
import { getDictionary, locales, resolveAcceptLanguage } from "../lib/i18n.ts";

assert.deepEqual(locales, ["en", "zh-CN", "ja", "ko", "es", "pt", "ru", "tr"]);

const negotiationCases = [
  ["ja-JP,ja;q=0.9,en;q=0.8", "ja"],
  ["ko-KR,ko;q=0.9", "ko"],
  ["ru-RU,ru;q=0.9", "ru"],
  ["zh-TW,zh-HK;q=0.9", "zh-CN"],
  ["pt-BR,pt;q=0.9", "pt"],
  ["es-419,es;q=0.9", "es"],
  ["fr-FR,ru;q=0.7", "ru"],
  ["fr-FR,en-US;q=0.8", "en"],
  ["fr-FR", "en"],
  ["tr-TR,tr;q=0.9", "tr"],
  ["en;q=0,ja;q=0.8", "ja"],
  [null, "en"],
];

for (const [header, expected] of negotiationCases) {
  assert.equal(resolveAcceptLanguage(header), expected, `Accept-Language ${header}`);
}

const requiredCopy = {
  home: ["heroTitle", "heroDescription", "ctaMeetScouts", "ctaTodaySignals", "adoptionLead", "adoptionCta", "singleOwner", "howTitle", "stepChoose", "stepChooseDetail", "stepCriteria", "stepCriteriaDetail", "stepDaily", "stepDailyDetail", "residentsTitle", "verifiedEarnings", "memoryNote", "machineEntrypoints", "apiDiscovery", "apiOpenApi", "apiGuide", "apiDigest"],
  scouts: ["title", "intro", "huntingGround", "awaitingAdoption", "noVerifiedRecord", "registerInterest", "wrenGround", "wrenIntro", "lanternGround", "lanternIntro", "sageGround", "sageIntro"],
  adopt: ["eyebrow", "title", "description", "email", "resident", "huntingPreference", "huntingPlaceholder", "minimumReward", "rewardPlaceholder", "freeOnly", "privacy", "submit", "submitting", "submitted", "success", "tooMany", "invalid"],
};

for (const locale of locales) {
  const dictionary = getDictionary(locale);
  for (const [namespace, keys] of Object.entries(requiredCopy)) {
    for (const key of keys) {
      const value = dictionary[namespace][key];
      assert.equal(typeof value, "string", `${locale}.${namespace}.${key} must be a string`);
      assert.ok(value.trim().length > 0, `${locale}.${namespace}.${key} must not be empty`);
      if (locale !== "en" && !(namespace === "home" && key === "apiOpenApi")) assert.notEqual(value, getDictionary("en")[namespace][key], `${locale}.${namespace}.${key} must not silently fall back to English`);
    }
  }
}

process.stdout.write(JSON.stringify({ status: "ok", locales, accept_language_cases: negotiationCases.length, localized_copy_namespaces: Object.keys(requiredCopy) }) + "\n");
