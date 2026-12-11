import Link from "next/link";
import { Bildirim } from "@/components/Bildirim";
import { TaliFormu } from "@/components/TaliFormu";
import { Tutar } from "@/components/Tutar";
import { db } from "@/db";
import { calistir } from "@/lib/eylem";
import { kullaniciGerekli, yoneticiGerekli } from "@/lib/oturum";
import { taliEkle } from "@/lib/servis";
import { TALI_TURU, taliListesi } from "@/lib/sorgu";
import { taliFormunuOku } from "@/lib/taliForm";
import type { SP } from "@/lib/tip";

export const dynamic = "force-dynamic";

async function ekle(f: FormData) {
  "use server";
  const k = await yoneticiGerekli();
  await calistir(
    () => taliEkle(db(), k, taliFormunuOku(f)),
    "/talilar",
    (id) => ({ yol: `/talilar/${id}`, mesaj: "Tali / prodüktör eklendi." }),
  );
}

export default async function Talilar({ searchParams }: { searchParams: SP }) {
  const k = await kullaniciGerekli();
  const { liste, dogrudan } = await taliListesi(db());
  return (
    <>
      <h1>Tali / Prodüktör</h1>
      <Bildirim sp={await searchParams} />
      <p className="soluk">
        Müşterinin portföy kaynağı burada tanımlanan tali acente veya prodüktördür. Müşteri kartındaki &quot;Portföy
        kaynağı&quot; bölümünden seçilir.
      </p>
      {k.rol === "yonetici" && (
        <details open={!liste.length}>
          <summary>+ Yeni tali / prodüktör</summary>
          <TaliFormu eylem={ekle} dugme="Kaydet" />
        </details>
      )}
      <div className="tablo-kap">
        <table>
          <thead>
            <tr>
              <th>Ad</th>
              <th>Tür</th>
              <th>Yetkili</th>
              <th>Telefon</th>
              <th className="sayi">Müşteri</th>
              <th className="sayi">Müşteri cari toplamı</th>
            </tr>
          </thead>
          <tbody>
            {liste.map((t) => (
              <tr key={t.id} className={t.aktif ? undefined : "iptal"}>
                <td>
                  <Link href={`/talilar/${t.id}`}>{t.ad}</Link>
                  {!t.aktif && <span className="rozet"> Pasif</span>}
                </td>
                <td>{TALI_TURU[t.tur]}</td>
                <td>{t.yetkili}</td>
                <td>{t.telefon}</td>
                <td className="sayi">
                  <Link href={`/musteriler?tali=${t.id}`}>{t.adet}</Link>
                </td>
                <td className="sayi">
                  <Tutar k={t.bakiye} isaretli />
                </td>
              </tr>
            ))}
            <tr>
              <td>
                <span className="soluk">Doğrudan (ofis müşterileri)</span>
              </td>
              <td></td>
              <td></td>
              <td></td>
              <td className="sayi">
                <Link href="/musteriler?tali=0">{dogrudan.adet}</Link>
              </td>
              <td className="sayi">
                <Tutar k={dogrudan.bakiye} isaretli />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="soluk">
        Dönemsel çekim, iade ve tahsilat toplamları için <Link href="/raporlar?tur=tali">Raporlar → Tali / prodüktör</Link>{" "}
        sayfasına bakın.
      </p>
    </>
  );
}
