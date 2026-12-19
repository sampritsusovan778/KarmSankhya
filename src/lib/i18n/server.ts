import { cookies } from "next/headers";
import { normalizeLocale, type Locale } from "./messages";

export const LOCALE_COOKIE_NAME = "sk_locale";

export async function getActiveLocale(fallback?: string | null): Promise<Locale> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(LOCALE_COOKIE_NAME)?.value ?? fallback;
  return normalizeLocale(raw);
}
