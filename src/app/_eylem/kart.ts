"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { kullaniciGerekli } from "@/lib/oturum";
import { IsHatasi, kartGorunurlukDegistir } from "@/lib/servis";

/** Panodaki onay kutusu: kartın çalışanlara görünürlüğünü değiştirir. Hata varsa mesajını döner. */
export async function kartGorunurlukEylemi(id: number, gorunur: boolean): Promise<string | null> {
  const k = await kullaniciGerekli();
  try {
    await kartGorunurlukDegistir(db(), k, id, gorunur);
  } catch (e) {
    if (e instanceof IsHatasi) return e.message;
    throw e;
  }
  revalidatePath("/");
  revalidatePath("/kartlar");
  return null;
}
