import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/db";
import { mevcutKullanici } from "@/lib/oturum";
import { raporParametreleri } from "@/lib/raporParam";
import { raporTablosu, tabloCsv } from "@/lib/raporVeri";

/** Raporu Excel'de açılabilen CSV olarak indirir. */
export async function GET(req: NextRequest) {
  const k = await mevcutKullanici();
  if (!k) return NextResponse.redirect(new URL("/giris", req.url));
  const p = raporParametreleri(Object.fromEntries(req.nextUrl.searchParams));
  const tablo = await raporTablosu(db(), k, p.tur, p.gorunum, { baslangic: p.baslangic, bitis: p.bitis }, p.id);
  const ad = `rapor-${p.tur}-${p.gorunum}-${p.baslangic}_${p.bitis}.csv`;
  return new NextResponse(tabloCsv(tablo), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${ad}"`,
    },
  });
}
