import { eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Bildirim } from "@/components/Bildirim";
import { TaliFormu } from "@/components/TaliFormu";
import { Tutar } from "@/components/Tutar";
import { db } from "@/db";
import { talilar } from "@/db/schema";
import { calistir } from "@/lib/eylem";
import { kullaniciGerekli, yoneticiGerekli } from "@/lib/oturum";
import { taliGuncelle } from "@/lib/servis";
import { musteriListesi, TALI_TURU } from "@/lib/sorgu";
import { taliFormunuOku } from "@/lib/taliForm";
import type { Params, SP } from "@/lib/tip";

export const dynamic = "force-dynamic";

export default async function TaliDetay({ params, searchParams }: { params: Params<"id">; searchParams: SP }) {
  const k = await kullaniciGerekli();
  const id = Number((await params).id);
  const [t] = await db().select().from(talilar).where(eq(talilar.id, id));
  if (!t) notFound();
  const musteriler = await musteriListesi(db(), "", 1000, id);
  const toplam = musteriler.reduce((s, m) => s + m.bakiye, 0);
  const yol = `/talilar/${id}`;

  async function guncelle(f: FormData) {
    "use server";
    const u = await yoneticiGerekli();
    await calistir(() => taliGuncelle(db(), u, id, taliFormunuOku(f)), yol, () => ({ yol, mesaj: "Bilgiler güncellendi." }));
  }

  return (
    <>
      <div className="satir" style={{ justifyContent: "space-between", marginBottom: 12 }}>
        <h1 style={{ margin: 0 }}>{t.ad}</h1>
        <Link className="buton ikincil" href={`/raporlar?tur=tali&gorunum=detay&id=${id}`}>
          Hareket raporu
        </Link>
      </div>
      <p className="soluk">
        {TALI_TURU[t.tur]}
        {t.yetkili ? ` · ${t.yetkili}` : ""}
        {t.telefon ? ` · ${t.telefon}` : ""}
        {t.eposta ? ` · ${t.eposta}` : ""}
        {!t.aktif && <span className="rozet kotu"> Pasif</span>}
      </p>
      {t.notlar && <p>{t.notlar}</p>}
      <Bildirim sp={await searchParams} />
      <div className="ozet">
        <div>
          Müşteri sayısı
          <b>{musteriler.length}</b>
        </div>
        <div>
          Müşterilerin cari toplamı
          <b>
            <Tutar k={toplam} isaretli /> TL
          </b>
        </div>
      </div>

      <h2>Müşterileri</h2>
      <div className="tablo-kap">
        <table>
          <thead>
            <tr>
              <th>Müşteri</th>
              <th>TCKN / VKN</th>
              <th>Telefon</th>
              <th className="sayi">Cari bakiye</th>
            </tr>
          </thead>
          <tbody>
            {musteriler.map((m) => (
              <tr key={m.id}>
                <td>
                  <Link href={`/musteriler/${m.id}`}>{m.ad}</Link>
                </td>
                <td>{m.tcknVkn}</td>
                <td>{m.telefon}</td>
                <td className="sayi">
                  <Tutar k={m.bakiye} isaretli />
                </td>
              </tr>
            ))}
            {!musteriler.length && (
              <tr>
                <td colSpan={4} className="soluk">
                  Bu kaynağa bağlı müşteri yok. Müşteri kartındaki &quot;Portföy kaynağı&quot; bölümünden bağlayabilirsiniz.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {k.rol === "yonetici" && (
        <details>
          <summary>Bilgileri düzenle</summary>
          <TaliFormu eylem={guncelle} t={t} dugme="Değişiklikleri kaydet" />
        </details>
      )}
    </>
  );
}
