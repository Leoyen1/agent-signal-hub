import { cookies, headers } from "next/headers";
import { getDictionary as getSharedDictionary, isLocale, resolveAcceptLanguage, type Locale } from "@/lib/i18n";

export async function getLocaleFromRequest(): Promise<Locale> {
  const cookieStore = await cookies();
  const localeCookie = cookieStore.get("ash_locale")?.value;
  if (isLocale(localeCookie)) return localeCookie;
  const requestHeaders = await headers();
  return resolveAcceptLanguage(requestHeaders.get("accept-language"));
}

export const getDictionary = getSharedDictionary;
