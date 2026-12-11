import "server-only";
import { headers } from "next/headers";

/** Uygulamanın dış adresi (e-postadaki bağlantılar için). İstek başlığına güvenmemek için önce ortam değişkenleri. */
export async function uygulamaAdresi() {
  if (process.env.UYGULAMA_ADRESI) return process.env.UYGULAMA_ADRESI.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host") ?? "localhost:3000"}`;
}
