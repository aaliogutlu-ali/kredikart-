import Link from "next/link";
import { Bildirim } from "@/components/Bildirim";
import { MusteriFormu } from "@/components/MusteriFormu";
import { MusteriSecici } from "@/components/MusteriSecici";
import { Tutar } from "@/components/Tutar";
import { db } from "@/db";
import { calistir, metin, tutar } from "@/lib/eylem";
import { musteriFormunuOku } from "@/lib/musteriForm";
import { kullaniciGerekli } from "@/lib/oturum";
import { musteriEkle, policeVeMusteriEkle } from "@/lib/servis";
import { musteriListesi, taliListesi } from "@/lib/sorgu";
import { tek, type SP } from "@/lib/tip";

export const dynamic = "force-dynamic";

async function ekle(f: FormData) {
  "use server";
  const k = await kullaniciGerekli();
  await calistir(
    () => musteriEkle(db(), k, musteriFormunuOku(f)),
    "/musteriler",
    (id) => ({ yol: `/musteriler/${id}`, mesaj: "Müşteri eklendi. Şimdi poliçelerini ekleyebilirsiniz." }),
  );
}

async function policeKaydet(f: FormData) {
  "use server";
  const k = await kullaniciGerekli();
  const m = metin(f, "musteri");
  const secilen = /^(\d+) - /.exec(m);
  await calistir(
    () =>
      policeVeMusteriEkle(db(), k, {
        policeNo: metin(f, "policeNo"),
        musteriId: secilen ? Number(secilen[1]) : undefined,
        musteriAdi: secilen ? undefined : m,
        sigortaSirketi: metin(f, "sigortaSirketi"),
        brans: metin(f, "brans"),
        baslangic: metin(f, "baslangic") || null,
        bitis: metin(f, "bitis") || null,
        prim: metin(f, "prim") ? tutar(f, "prim", "Prim") : null,
      }),
    "/musteriler",
    (r) => ({
      yol: `/musteriler/${r.musteriId}`,
      mesaj: r.yeniMusteri ? "Poliçe eklendi; müşteri kaydı otomatik açıldı. Bilgilerini tamamlayabilirsiniz." : "Poliçe eklendi.",
    }),
  );
}

export default async function Musteriler({ searchParams }: { searchParams: SP }) {
  const k = await kullaniciGerekli();
  const sp = await searchParams;
  const q = tek(sp.q);
  const taliSecim = tek(sp.tali);
  const taliId = taliSecim === "" ? undefined : Number(taliSecim) || 0;
  const [liste, { liste: talilar }] = await Promise.all([musteriListesi(db(), q, 300, taliId), taliListesi(db())]);
  const toplam = liste.reduce((s, m) => s + m.bakiye, 0);
  return (
    <>
      <h1>Müşteriler</h1>
      <Bildirim sp={sp} />
      <form className="kutu satir">
        <label style={{ flex: 1 }}>
          Ara (ad, TCKN/VKN veya poliçe no)
          <input name="q" defaultValue={q} />
        </label>
        <label>
          Portföy kaynağı
          <select name="tali" defaultValue={taliSecim}>
            <option value="">Tümü</option>
            <option value="0">Doğrudan (ofis)</option>
            {talilar.map((t) => (
              <option key={t.id} value={t.id}>
                {t.ad}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="ikincil">
          Ara
        </button>
      </form>
      <details>
        <summary>+ Yeni müşteri</summary>
        <MusteriFormu
          eylem={ekle}
          yonetici={k.rol === "yonetici"}
          dugme="Müşteriyi kaydet"
          talilar={talilar}
          varsayilanTali={taliId || undefined}
        />
      </details>
      <details>
        <summary>+ Yeni poliçe (müşteri kayıtlı değilse otomatik açılır)</summary>
        <form action={policeKaydet} className="kutu">
          <div className="izgara">
            <label>
              Poliçe no
              <input name="policeNo" required />
            </label>
            <MusteriSecici name="musteri" etiket="Müşteri" />
            <label>
              Sigorta şirketi
              <input name="sigortaSirketi" />
            </label>
            <label>
              Branş
              <input name="brans" placeholder="Trafik, Kasko, DASK…" />
            </label>
            <label>
              Başlangıç
              <input name="baslangic" type="date" />
            </label>
            <label>
              Bitiş
              <input name="bitis" type="date" />
            </label>
            <label>
              Prim (TL)
              <input name="prim" inputMode="decimal" />
            </label>
          </div>
          <p />
          <button type="submit">Poliçeyi kaydet</button>
        </form>
      </details>
      <div className="tablo-kap">
        <table>
          <thead>
            <tr>
              <th>Müşteri</th>
              <th>TCKN / VKN</th>
              <th>Telefon</th>
              <th>Portföy kaynağı</th>
              <th className="sayi">Cari bakiye</th>
            </tr>
          </thead>
          <tbody>
            {liste.map((m) => (
              <tr key={m.id}>
                <td>
                  <Link href={`/musteriler/${m.id}`}>{m.ad}</Link>
                </td>
                <td>{m.tcknVkn}</td>
                <td>{m.telefon}</td>
                <td>{m.taliId ? <Link href={`/talilar/${m.taliId}`}>{m.tali}</Link> : <span className="soluk">Doğrudan</span>}</td>
                <td className="sayi">
                  <Tutar k={m.bakiye} isaretli />
                </td>
              </tr>
            ))}
            {!liste.length && (
              <tr>
                <td colSpan={5} className="soluk">
                  Müşteri bulunamadı.
                </td>
              </tr>
            )}
          </tbody>
          {liste.length > 0 && (
            <tfoot>
              <tr>
                <th colSpan={4}>Listelenen müşterilerin toplam bakiyesi</th>
                <th className="sayi">
                  <Tutar k={toplam} isaretli />
                </th>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      <p className="soluk">Pozitif bakiye müşterinin size borcu, eksi bakiye fazla ödemesidir. En fazla 300 müşteri listelenir.</p>
    </>
  );
}
