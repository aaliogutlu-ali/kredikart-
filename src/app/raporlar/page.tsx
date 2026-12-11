import Link from "next/link";
import { Bildirim } from "@/components/Bildirim";
import { MusteriSecici } from "@/components/MusteriSecici";
import { Tutar } from "@/components/Tutar";
import { YazdirDugmesi } from "@/components/YazdirDugmesi";
import { db } from "@/db";
import { tarihYaz } from "@/lib/hesap";
import { kullaniciGerekli } from "@/lib/oturum";
import { raporParametreleri, raporSorgusu } from "@/lib/raporParam";
import { RAPOR_ADI, raporTablosu, type Hucre, type RaporTuru } from "@/lib/raporVeri";
import { kartEtiketi, kartGorebilir, kartOzetleri, taliListesi } from "@/lib/sorgu";
import type { SP } from "@/lib/tip";

export const dynamic = "force-dynamic";

function HucreG({ h, sayi }: { h: Hucre; sayi?: boolean }) {
  const ic = h.k !== undefined ? <Tutar k={h.k} isaretli={h.isaretli} /> : h.m;
  return <td className={sayi ? "sayi" : undefined}>{h.link ? <Link href={h.link}>{ic}</Link> : ic}</td>;
}

export default async function Raporlar({ searchParams }: { searchParams: SP }) {
  const k = await kullaniciGerekli();
  const sp = await searchParams;
  const p = raporParametreleri(sp);
  const d = { baslangic: p.baslangic, bitis: p.bitis };
  const [tablo, kartlar, { liste: talilar }] = await Promise.all([
    raporTablosu(db(), k, p.tur, p.gorunum, d, p.id),
    p.tur === "kart" ? kartOzetleri(db()) : Promise.resolve([]),
    p.tur === "tali" ? taliListesi(db()) : Promise.resolve({ liste: [] }),
  ]);
  const gorunurKartlar = kartlar.filter((x) => kartGorebilir(k, x));
  const sekme = (t: RaporTuru) => `/raporlar?${raporSorgusu({ ...p, tur: t, id: undefined })}`;
  const gorunum = (g: string) => `/raporlar?${raporSorgusu({ ...p, gorunum: g, id: g === "ozet" ? undefined : p.id })}`;

  return (
    <>
      <div className="satir" style={{ justifyContent: "space-between", marginBottom: 12 }}>
        <h1 style={{ margin: 0 }}>Raporlar</h1>
        <div className="satir yazdirma">
          <a className="buton ikincil" href={`/raporlar/indir?${raporSorgusu(p)}`}>
            Excel&apos;e aktar
          </a>
          <YazdirDugmesi />
        </div>
      </div>
      <Bildirim sp={sp} />
      <nav className="sekmeler" aria-label="Rapor türü">
        {(Object.keys(RAPOR_ADI) as RaporTuru[]).map((t) => (
          <Link key={t} href={sekme(t)} className={p.tur === t ? "aktif" : undefined}>
            {RAPOR_ADI[t]}
          </Link>
        ))}
      </nav>

      <form className="kutu satir filtre">
        <input type="hidden" name="tur" value={p.tur} />
        <input type="hidden" name="gorunum" value={p.gorunum} />
        <label>
          Başlangıç
          <input type="date" name="baslangic" defaultValue={p.baslangic} />
        </label>
        <label>
          Bitiş
          <input type="date" name="bitis" defaultValue={p.bitis} />
        </label>
        {p.gorunum === "detay" && p.tur === "kart" && (
          <label>
            Kart
            <select name="id" defaultValue={p.id ?? ""}>
              <option value="">Tüm kartlar</option>
              {gorunurKartlar.map((x) => (
                <option key={x.id} value={x.id}>
                  {kartEtiketi(x)}
                </option>
              ))}
            </select>
          </label>
        )}
        {p.gorunum === "detay" && p.tur === "musteri" && (
          <MusteriSecici name="musteri" etiket="Müşteri" zorunlu={false} yeniAcilir={false} ilkDeger={p.musteriMetni} />
        )}
        {p.gorunum === "detay" && p.tur === "tali" && (
          <label>
            Tali / prodüktör
            <select name="id" defaultValue={p.id ?? ""}>
              <option value="">Tümü</option>
              <option value="0">Doğrudan (ofis)</option>
              {talilar.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.ad}
                </option>
              ))}
            </select>
          </label>
        )}
        <button type="submit" className="ikincil">
          Göster
        </button>
        <span style={{ flex: 1 }} />
        <span className="gorunum" role="group" aria-label="Görünüm">
          <Link href={gorunum("ozet")} className={p.gorunum === "ozet" ? "aktif" : undefined}>
            Özet
          </Link>
          <Link href={gorunum("detay")} className={p.gorunum === "detay" ? "aktif" : undefined}>
            Detay liste
          </Link>
        </span>
      </form>

      <h2 style={{ marginTop: 0 }}>
        {RAPOR_ADI[p.tur]} {p.gorunum === "ozet" ? "özet" : "detay"} · {tarihYaz(p.baslangic)} – {tarihYaz(p.bitis)}
      </h2>
      <div className="tablo-kap">
        <table>
          <thead>
            <tr>
              {tablo.basliklar.map((b) => (
                <th key={b.ad} className={b.sayi ? "sayi" : undefined}>
                  {b.ad}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tablo.satirlar.map((s, i) => (
              <tr key={i} className={s.araToplam ? "ara-toplam" : s.soluk ? "iptal" : undefined}>
                {s.hucreler.map((h, j) => (
                  <HucreG key={j} h={h} sayi={tablo.basliklar[j]?.sayi} />
                ))}
              </tr>
            ))}
            {!tablo.satirlar.length && (
              <tr>
                <td colSpan={tablo.basliklar.length} className="soluk">
                  Bu dönemde kayıt yok.
                </td>
              </tr>
            )}
          </tbody>
          {tablo.toplam && tablo.satirlar.length > 0 && (
            <tfoot>
              <tr>
                {tablo.toplam.map((h, j) => (
                  <th key={j} className={tablo.basliklar[j]?.sayi ? "sayi" : undefined}>
                    {h.k !== undefined ? <Tutar k={h.k} isaretli={h.isaretli} /> : h.m}
                  </th>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      <p className="soluk">
        Çekim, iade, tahsilat ve ödeme tutarları seçilen tarih aralığına aittir; iptal edilen kayıtlar dahil edilmez.
        Kullanılabilir limit, ödenecek borç ve cari bakiye bugünkü durumu gösterir.
        {p.gorunum === "ozet" && " Ayrıntı için satırdaki ada tıklayın."}
      </p>
    </>
  );
}
