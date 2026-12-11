import "server-only";
import type { Db } from "@/db";
import { tarihYaz } from "./hesap";
import { tutarYaz } from "./para";
import { cariHareketleri, kartHareketleri, kartRaporu, musteriRaporu, taliRaporu, type Donem } from "./rapor";
import type { Oturum } from "./servis";

export type RaporTuru = "kart" | "musteri" | "tali";
export type Gorunum = "ozet" | "detay";

export const RAPOR_ADI: Record<RaporTuru, string> = {
  kart: "Kart bazında",
  musteri: "Müşteri bazında",
  tali: "Tali / prodüktör bazında",
};

/** Rapor tablosu: başlıklar, satırlar (hücreler metin veya kuruş), isteğe bağlı bağlantı ve toplam satırı. */
export type Hucre = { m?: string; k?: number; link?: string; isaretli?: boolean };
export type Tablo = {
  basliklar: { ad: string; sayi?: boolean }[];
  satirlar: { hucreler: Hucre[]; araToplam?: boolean; soluk?: boolean }[];
  toplam?: Hucre[];
};

const m = (v: string | null | undefined, link?: string): Hucre => ({ m: v ?? "", link });
const k = (v: number, isaretli = false): Hucre => ({ k: v, isaretli });
const bos: Hucre = { m: "" };

function topla<T>(l: T[], f: (x: T) => number) {
  return l.reduce((s, x) => s + f(x), 0);
}

/** Detay satırlarını gruba göre ara toplamlarla dizer. */
function grupla<T>(
  l: T[],
  anahtar: (x: T) => string,
  satir: (x: T) => Hucre[],
  araToplam: (grup: T[], ad: string) => Hucre[],
  gruplu: boolean,
) {
  const sonuc: Tablo["satirlar"] = [];
  let grup: T[] = [];
  const bitir = () => {
    if (gruplu && grup.length) sonuc.push({ hucreler: araToplam(grup, anahtar(grup[0])), araToplam: true });
    grup = [];
  };
  for (const x of l) {
    if (grup.length && anahtar(grup[0]) !== anahtar(x)) bitir();
    grup.push(x);
    sonuc.push({ hucreler: satir(x) });
  }
  bitir();
  return sonuc;
}

export async function raporTablosu(
  db: Db,
  oturum: Oturum,
  tur: RaporTuru,
  gorunum: Gorunum,
  d: Donem,
  id: number | undefined,
): Promise<Tablo> {
  const sadeceGorunur = oturum.rol !== "yonetici";

  if (tur === "kart" && gorunum === "ozet") {
    const r = await kartRaporu(db, d, sadeceGorunur);
    return {
      basliklar: [
        { ad: "Kart" },
        { ad: "Kart sahibi" },
        { ad: "İşlem adedi", sayi: true },
        { ad: "Çekim", sayi: true },
        { ad: "İade", sayi: true },
        { ad: "Net çekim", sayi: true },
        { ad: "Kart ödemesi", sayi: true },
        { ad: "Limit", sayi: true },
        { ad: "Kullanılabilir (bugün)", sayi: true },
        { ad: "Ödenecek borç (bugün)", sayi: true },
      ],
      satirlar: r.map((x) => ({
        soluk: !x.aktif,
        hucreler: [
          m(x.etiket, `/raporlar?tur=kart&gorunum=detay&id=${x.id}&baslangic=${d.baslangic}&bitis=${d.bitis}`),
          m(x.sahipAdi),
          m(String(x.islemAdedi)),
          k(x.cekim),
          k(x.iade),
          k(x.cekim - x.iade),
          k(x.odeme),
          k(x.limit),
          k(x.kullanilabilir, true),
          k(x.odenecekBorc),
        ],
      })),
      toplam: [
        m("Toplam"),
        bos,
        m(String(topla(r, (x) => x.islemAdedi))),
        k(topla(r, (x) => x.cekim)),
        k(topla(r, (x) => x.iade)),
        k(topla(r, (x) => x.cekim - x.iade)),
        k(topla(r, (x) => x.odeme)),
        k(topla(r, (x) => x.limit)),
        k(topla(r, (x) => x.kullanilabilir), true),
        k(topla(r, (x) => x.odenecekBorc)),
      ],
    };
  }

  if (tur === "kart") {
    const r = await kartHareketleri(db, d, id, sadeceGorunur);
    const tAd = { cekim: "Çekim", iade: "İade", odeme: "Ödeme" } as const;
    return {
      basliklar: [
        { ad: "Kart" },
        { ad: "Tarih" },
        { ad: "Tür" },
        { ad: "Müşteri / poliçe · açıklama" },
        { ad: "Taksit", sayi: true },
        { ad: "Borç (+) / alacak (−)", sayi: true },
        { ad: "Giren" },
      ],
      satirlar: grupla(
        r,
        (x) => `${x.kartId}`,
        (x) => [
          m(x.kart, `/kartlar/${x.kartId}`),
          m(tarihYaz(x.tarih)),
          m(tAd[x.tur]),
          m(x.aciklama, x.tur === "odeme" ? undefined : `/islemler/${x.kayitId}`),
          m(x.taksit > 1 ? String(x.taksit) : ""),
          k(x.tutar, true),
          m(x.giren),
        ],
        (g) => [m(`${g[0].kart} toplamı`), bos, bos, m(`${g.length} kayıt`), bos, k(topla(g, (x) => x.tutar), true), bos],
        !id,
      ),
      toplam: [m("Genel toplam"), bos, bos, m(`${r.length} kayıt`), bos, k(topla(r, (x) => x.tutar), true), bos],
    };
  }

  if (gorunum === "ozet" && tur === "musteri") {
    const r = (await musteriRaporu(db, d)).filter((x) => x.cekim || x.iade || x.tahsilat || x.bakiye);
    return {
      basliklar: [
        { ad: "Müşteri" },
        { ad: "Portföy kaynağı" },
        { ad: "Çekim", sayi: true },
        { ad: "İade", sayi: true },
        { ad: "Tahsilat", sayi: true },
        { ad: "Dönem net", sayi: true },
        { ad: "Cari bakiye (bugün)", sayi: true },
      ],
      satirlar: r.map((x) => ({
        hucreler: [
          m(x.ad, `/raporlar?tur=musteri&gorunum=detay&id=${x.id}&baslangic=${d.baslangic}&bitis=${d.bitis}`),
          m(x.tali ?? "Doğrudan"),
          k(x.cekim),
          k(x.iade),
          k(x.tahsilat),
          k(x.cekim - x.iade - x.tahsilat, true),
          k(x.bakiye, true),
        ],
      })),
      toplam: [
        m(`Toplam (${r.length} müşteri)`),
        bos,
        k(topla(r, (x) => x.cekim)),
        k(topla(r, (x) => x.iade)),
        k(topla(r, (x) => x.tahsilat)),
        k(topla(r, (x) => x.cekim - x.iade - x.tahsilat), true),
        k(topla(r, (x) => x.bakiye), true),
      ],
    };
  }

  if (gorunum === "ozet") {
    const r = (await taliRaporu(db, d)).filter((x) => x.id === 0 || x.aktif || x.musteriSayisi);
    return {
      basliklar: [
        { ad: "Tali / prodüktör" },
        { ad: "Tür" },
        { ad: "Müşteri", sayi: true },
        { ad: "Çekim", sayi: true },
        { ad: "İade", sayi: true },
        { ad: "Tahsilat", sayi: true },
        { ad: "Dönem net", sayi: true },
        { ad: "Müşteri cari toplamı (bugün)", sayi: true },
      ],
      satirlar: r.map((x) => ({
        soluk: !x.aktif,
        hucreler: [
          m(x.ad, `/raporlar?tur=tali&gorunum=detay&id=${x.id}&baslangic=${d.baslangic}&bitis=${d.bitis}`),
          m(x.tur === "produktor" ? "Prodüktör" : x.tur === "tali" ? "Tali acente" : ""),
          m(String(x.musteriSayisi)),
          k(x.cekim),
          k(x.iade),
          k(x.tahsilat),
          k(x.cekim - x.iade - x.tahsilat, true),
          k(x.bakiye, true),
        ],
      })),
      toplam: [
        m("Toplam"),
        bos,
        m(String(topla(r, (x) => x.musteriSayisi))),
        k(topla(r, (x) => x.cekim)),
        k(topla(r, (x) => x.iade)),
        k(topla(r, (x) => x.tahsilat)),
        k(topla(r, (x) => x.cekim - x.iade - x.tahsilat), true),
        k(topla(r, (x) => x.bakiye), true),
      ],
    };
  }

  // Müşteri veya tali detayı: cari hareketleri.
  const r = await cariHareketleri(db, d, tur === "musteri" ? { musteriId: id } : { taliId: id });
  const taliGrubu = tur === "tali";
  return {
    basliklar: [
      { ad: taliGrubu ? "Tali / prodüktör" : "Müşteri" },
      { ad: taliGrubu ? "Müşteri" : "Portföy kaynağı" },
      { ad: "Tarih" },
      { ad: "Açıklama" },
      { ad: "Borç", sayi: true },
      { ad: "Alacak", sayi: true },
    ],
    satirlar: grupla(
      r,
      (x) => (taliGrubu ? String(x.taliId ?? 0) : String(x.musteriId)),
      (x) => [
        taliGrubu ? m(x.tali ?? "Doğrudan (ofis)", x.taliId ? `/talilar/${x.taliId}` : undefined) : m(x.musteri, `/musteriler/${x.musteriId}`),
        taliGrubu ? m(x.musteri, `/musteriler/${x.musteriId}`) : m(x.tali ?? "Doğrudan"),
        m(tarihYaz(x.tarih)),
        m(x.aciklama, x.tur === "islem" ? `/islemler/${x.kayitId}` : undefined),
        x.borc ? k(x.borc) : bos,
        x.alacak ? k(x.alacak) : bos,
      ],
      (g) => [
        m(`${taliGrubu ? g[0].tali ?? "Doğrudan (ofis)" : g[0].musteri} toplamı`),
        bos,
        bos,
        m(`net ${tutarYaz(topla(g, (x) => x.borc - x.alacak))}`),
        k(topla(g, (x) => x.borc)),
        k(topla(g, (x) => x.alacak)),
      ],
      id === undefined,
    ),
    toplam: [
      m("Genel toplam"),
      bos,
      bos,
      m(`${r.length} hareket · net ${tutarYaz(topla(r, (x) => x.borc - x.alacak))}`),
      k(topla(r, (x) => x.borc)),
      k(topla(r, (x) => x.alacak)),
    ],
  };
}

/** Excel'in Türkçe ayarlarıyla açılan CSV (noktalı virgül, UTF-8 BOM). */
export function tabloCsv(t: Tablo): string {
  const h = (x: Hucre) => {
    const v = x.k !== undefined ? tutarYaz(x.k) : (x.m ?? "");
    return /[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  };
  const satirlar = [
    t.basliklar.map((b) => h({ m: b.ad })).join(";"),
    ...t.satirlar.map((s) => s.hucreler.map(h).join(";")),
    ...(t.toplam ? [t.toplam.map(h).join(";")] : []),
  ];
  return "﻿" + satirlar.join("\r\n");
}
