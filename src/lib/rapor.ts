// Raporlar: kart, müşteri ve tali / prodüktör bazında özet ve detay listeler.
import { and, asc, eq, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { islemKalemleri, islemler, kartlar, kartOdemeleri, kullanicilar, musteriler, policeler, tahsilatlar, talilar } from "@/db/schema";
import type { Tarih } from "./hesap";
import { kartOzetleri } from "./sorgu";

const n = (v: unknown) => Number(v ?? 0);

export type Donem = { baslangic: Tarih; bitis: Tarih };

// ---------- Kart bazında ----------

export type KartRaporSatiri = {
  id: number;
  etiket: string;
  sahipAdi: string;
  aktif: boolean;
  limit: number;
  kullanilabilir: number;
  odenecekBorc: number;
  islemAdedi: number;
  cekim: number;
  iade: number;
  odeme: number;
};

/** Dönem içindeki çekim, iade ve ödeme toplamları; limit ve borç bugünkü durumdur. */
export async function kartRaporu(db: Db, d: Donem, sadeceGorunur: boolean): Promise<KartRaporSatiri[]> {
  const ozet = (await kartOzetleri(db)).filter((k) => !sadeceGorunur || k.calisanaGorunur);
  const islemT = await db
    .select({
      kartId: islemler.kartId,
      adet: sql<string>`count(*) filter (where ${islemler.tur} = 'cekim')`,
      cekim: sql<string>`coalesce(sum(${islemler.tutar}) filter (where ${islemler.tur} = 'cekim'), 0)`,
      iade: sql<string>`coalesce(sum(${islemler.tutar}) filter (where ${islemler.tur} = 'iade'), 0)`,
    })
    .from(islemler)
    .where(
      and(
        eq(islemler.iptal, false),
        eq(islemler.acilis, false),
        sql`${islemler.tarih} between ${d.baslangic} and ${d.bitis}`,
      ),
    )
    .groupBy(islemler.kartId);
  const odemeT = await db
    .select({ kartId: kartOdemeleri.kartId, toplam: sql<string>`coalesce(sum(${kartOdemeleri.tutar}), 0)` })
    .from(kartOdemeleri)
    .where(and(eq(kartOdemeleri.iptal, false), sql`${kartOdemeleri.tarih} between ${d.baslangic} and ${d.bitis}`))
    .groupBy(kartOdemeleri.kartId);
  const im = new Map(islemT.map((r) => [r.kartId, r]));
  const om = new Map(odemeT.map((r) => [r.kartId, n(r.toplam)]));
  return ozet.map((k) => {
    const i = im.get(k.id);
    return {
      id: k.id,
      etiket: `${k.banka}${k.kartAdi ? " " + k.kartAdi : ""} •${k.son4}`,
      sahipAdi: k.sahipAdi,
      aktif: k.aktif,
      limit: k.limit,
      kullanilabilir: k.kullanilabilir,
      odenecekBorc: k.kullanilan,
      islemAdedi: n(i?.adet),
      cekim: n(i?.cekim),
      iade: n(i?.iade),
      odeme: om.get(k.id) ?? 0,
    };
  });
}

export type KartHareketi = {
  kartId: number;
  kart: string;
  tarih: Tarih;
  tur: "cekim" | "iade" | "odeme";
  aciklama: string;
  taksit: number;
  /** Karta borç yazan tutar (+), borcu azaltan (−). */
  tutar: number;
  kayitId: number;
  giren: string;
};

export async function kartHareketleri(db: Db, d: Donem, kartId: number | undefined, sadeceGorunur: boolean) {
  const kartEtiket = sql<string>`${kartlar.banka} || coalesce(' ' || nullif(${kartlar.kartAdi}, ''), '') || ' •' || ${kartlar.son4}`;
  const kosulKart = and(
    kartId ? eq(kartlar.id, kartId) : undefined,
    sadeceGorunur ? eq(kartlar.calisanaGorunur, true) : undefined,
  );
  const isl = await db
    .select({
      kartId: kartlar.id,
      kart: kartEtiket,
      tarih: islemler.tarih,
      tur: islemler.tur,
      tutar: islemler.tutar,
      taksit: islemler.taksitSayisi,
      kayitId: islemler.id,
      aciklama: islemler.aciklama,
      giren: kullanicilar.ad,
      kalemOzeti: sql<string>`(select string_agg(m.ad || coalesce(' / ' || p.police_no, ''), ', ') from ${islemKalemleri} k join ${musteriler} m on m.id = k.musteri_id left join ${policeler} p on p.id = k.police_id where k.islem_id = ${islemler.id})`,
    })
    .from(islemler)
    .innerJoin(kartlar, eq(kartlar.id, islemler.kartId))
    .innerJoin(kullanicilar, eq(kullanicilar.id, islemler.olusturanId))
    .where(
      and(
        eq(islemler.iptal, false),
        eq(islemler.acilis, false),
        sql`${islemler.tarih} between ${d.baslangic} and ${d.bitis}`,
        kosulKart,
      ),
    );
  const ode = await db
    .select({
      kartId: kartlar.id,
      kart: kartEtiket,
      tarih: kartOdemeleri.tarih,
      tutar: kartOdemeleri.tutar,
      odemeTuru: kartOdemeleri.tur,
      kayitId: kartOdemeleri.id,
      aciklama: kartOdemeleri.aciklama,
      giren: kullanicilar.ad,
    })
    .from(kartOdemeleri)
    .innerJoin(kartlar, eq(kartlar.id, kartOdemeleri.kartId))
    .innerJoin(kullanicilar, eq(kullanicilar.id, kartOdemeleri.olusturanId))
    .where(and(eq(kartOdemeleri.iptal, false), sql`${kartOdemeleri.tarih} between ${d.baslangic} and ${d.bitis}`, kosulKart));
  const odemeAdi = { serbest: "serbest", ekstre: "ekstre tamamı", asgari: "asgari" } as const;
  const satirlar: KartHareketi[] = [
    ...isl.map((x) => ({
      kartId: x.kartId,
      kart: x.kart,
      tarih: x.tarih,
      tur: x.tur,
      aciklama: [x.kalemOzeti, x.aciklama].filter(Boolean).join(" · "),
      taksit: x.taksit,
      tutar: x.tur === "cekim" ? x.tutar : -x.tutar,
      kayitId: x.kayitId,
      giren: x.giren,
    })),
    ...ode.map((x) => ({
      kartId: x.kartId,
      kart: x.kart,
      tarih: x.tarih,
      tur: "odeme" as const,
      aciklama: [`Kart ödemesi (${odemeAdi[x.odemeTuru]})`, x.aciklama].filter(Boolean).join(" · "),
      taksit: 0,
      tutar: -x.tutar,
      kayitId: x.kayitId,
      giren: x.giren,
    })),
  ];
  return satirlar.sort((a, b) => a.kart.localeCompare(b.kart, "tr") || a.kartId - b.kartId || a.tarih.localeCompare(b.tarih));
}

// ---------- Müşteri bazında ----------

const M_ID = sql.raw(`"musteriler"."id"`);

export type MusteriRaporSatiri = {
  id: number;
  ad: string;
  taliId: number | null;
  tali: string | null;
  cekim: number;
  iade: number;
  tahsilat: number;
  bakiye: number;
};

/** Her müşterinin dönem içi çekim, iade, tahsilat toplamı ve bugünkü cari bakiyesi. */
export async function musteriRaporu(db: Db, d: Donem, taliId?: number): Promise<MusteriRaporSatiri[]> {
  const donemKalem = (tur: "cekim" | "iade") =>
    sql<string>`coalesce((select sum(k.tutar) from ${islemKalemleri} k join ${islemler} i on i.id = k.islem_id where k.musteri_id = ${M_ID} and not i.iptal and i.tur = ${tur} and i.tarih between ${d.baslangic} and ${d.bitis}), 0)`;
  const r = await db
    .select({
      id: musteriler.id,
      ad: musteriler.ad,
      taliId: musteriler.taliId,
      tali: talilar.ad,
      cekim: donemKalem("cekim"),
      iade: donemKalem("iade"),
      tahsilat: sql<string>`coalesce((select sum(t.tutar) from ${tahsilatlar} t where t.musteri_id = ${M_ID} and not t.iptal and t.tarih between ${d.baslangic} and ${d.bitis}), 0)`,
      bakiye: sql<string>`"musteriler"."acilis_bakiye"
        + coalesce((select sum(case when i.tur = 'cekim' then k.tutar else -k.tutar end) from ${islemKalemleri} k join ${islemler} i on i.id = k.islem_id where k.musteri_id = ${M_ID} and not i.iptal), 0)
        - coalesce((select sum(t.tutar) from ${tahsilatlar} t where t.musteri_id = ${M_ID} and not t.iptal), 0)`,
    })
    .from(musteriler)
    .leftJoin(talilar, eq(talilar.id, musteriler.taliId))
    .where(
      taliId === undefined ? undefined : taliId === 0 ? sql`${musteriler.taliId} is null` : eq(musteriler.taliId, taliId),
    )
    .orderBy(asc(musteriler.ad));
  return r.map((x) => ({ ...x, cekim: n(x.cekim), iade: n(x.iade), tahsilat: n(x.tahsilat), bakiye: n(x.bakiye) }));
}

export type CariHareket = {
  tarih: Tarih;
  musteriId: number;
  musteri: string;
  taliId: number | null;
  tali: string | null;
  aciklama: string;
  borc: number;
  alacak: number;
  tur: "islem" | "tahsilat";
  kayitId: number;
};

/** Dönem içindeki cari hareketleri. taliId: 0 = doğrudan müşteriler. */
export async function cariHareketleri(
  db: Db,
  d: Donem,
  f: { musteriId?: number; taliId?: number },
): Promise<CariHareket[]> {
  const musteriKosul = and(
    f.musteriId ? eq(musteriler.id, f.musteriId) : undefined,
    f.taliId === undefined ? undefined : f.taliId === 0 ? sql`${musteriler.taliId} is null` : eq(musteriler.taliId, f.taliId),
  );
  const kalemler = await db
    .select({
      tarih: islemler.tarih,
      musteriId: musteriler.id,
      musteri: musteriler.ad,
      taliId: musteriler.taliId,
      tali: talilar.ad,
      tur: islemler.tur,
      tutar: islemKalemleri.tutar,
      taksit: islemler.taksitSayisi,
      policeNo: policeler.policeNo,
      banka: kartlar.banka,
      son4: kartlar.son4,
      aciklama: islemler.aciklama,
      kayitId: islemler.id,
    })
    .from(islemKalemleri)
    .innerJoin(islemler, eq(islemler.id, islemKalemleri.islemId))
    .innerJoin(kartlar, eq(kartlar.id, islemler.kartId))
    .innerJoin(musteriler, eq(musteriler.id, islemKalemleri.musteriId))
    .leftJoin(talilar, eq(talilar.id, musteriler.taliId))
    .leftJoin(policeler, eq(policeler.id, islemKalemleri.policeId))
    .where(and(eq(islemler.iptal, false), sql`${islemler.tarih} between ${d.baslangic} and ${d.bitis}`, musteriKosul));
  const tah = await db
    .select({
      tarih: tahsilatlar.tarih,
      musteriId: musteriler.id,
      musteri: musteriler.ad,
      taliId: musteriler.taliId,
      tali: talilar.ad,
      tutar: tahsilatlar.tutar,
      yontem: tahsilatlar.yontem,
      aciklama: tahsilatlar.aciklama,
      kayitId: tahsilatlar.id,
    })
    .from(tahsilatlar)
    .innerJoin(musteriler, eq(musteriler.id, tahsilatlar.musteriId))
    .leftJoin(talilar, eq(talilar.id, musteriler.taliId))
    .where(and(eq(tahsilatlar.iptal, false), sql`${tahsilatlar.tarih} between ${d.baslangic} and ${d.bitis}`, musteriKosul));
  const yontem = { nakit: "Nakit", havale: "Havale/EFT", cek: "Çek", diger: "Diğer" } as const;
  const satirlar: CariHareket[] = [
    ...kalemler.map((k) => ({
      tarih: k.tarih,
      musteriId: k.musteriId,
      musteri: k.musteri,
      taliId: k.taliId,
      tali: k.tali,
      aciklama: [
        k.tur === "cekim" ? "Kartla çekim" : "İade",
        k.policeNo ? "Poliçe " + k.policeNo : "",
        `${k.banka} •${k.son4}`,
        k.taksit > 1 ? `${k.taksit} taksit` : "",
        k.aciklama,
      ]
        .filter(Boolean)
        .join(" · "),
      borc: k.tur === "cekim" ? k.tutar : 0,
      alacak: k.tur === "iade" ? k.tutar : 0,
      tur: "islem" as const,
      kayitId: k.kayitId,
    })),
    ...tah.map((t) => ({
      tarih: t.tarih,
      musteriId: t.musteriId,
      musteri: t.musteri,
      taliId: t.taliId,
      tali: t.tali,
      aciklama: ["Tahsilat", yontem[t.yontem], t.aciklama].filter(Boolean).join(" · "),
      borc: 0,
      alacak: t.tutar,
      tur: "tahsilat" as const,
      kayitId: t.kayitId,
    })),
  ];
  return satirlar.sort(
    (a, b) =>
      (a.tali ?? "").localeCompare(b.tali ?? "", "tr") ||
      a.musteri.localeCompare(b.musteri, "tr") ||
      a.musteriId - b.musteriId ||
      a.tarih.localeCompare(b.tarih),
  );
}

// ---------- Tali / prodüktör bazında ----------

export type TaliRaporSatiri = {
  id: number;
  ad: string;
  tur: "tali" | "produktor" | null;
  aktif: boolean;
  musteriSayisi: number;
  cekim: number;
  iade: number;
  tahsilat: number;
  bakiye: number;
};

/** Müşteri raporunu portföy kaynağına göre toplar. id 0 = doğrudan (ofis) müşterileri. */
export async function taliRaporu(db: Db, d: Donem): Promise<TaliRaporSatiri[]> {
  const [musteriSatirlari, talilerListesi] = await Promise.all([
    musteriRaporu(db, d),
    db.select().from(talilar).orderBy(asc(talilar.ad)),
  ]);
  const bos = (id: number, ad: string, tur: TaliRaporSatiri["tur"], aktif: boolean): TaliRaporSatiri => ({
    id,
    ad,
    tur,
    aktif,
    musteriSayisi: 0,
    cekim: 0,
    iade: 0,
    tahsilat: 0,
    bakiye: 0,
  });
  const m = new Map<number, TaliRaporSatiri>(talilerListesi.map((t) => [t.id, bos(t.id, t.ad, t.tur, t.aktif)]));
  m.set(0, bos(0, "Doğrudan (ofis)", null, true));
  for (const x of musteriSatirlari) {
    const t = m.get(x.taliId ?? 0)!;
    t.musteriSayisi++;
    t.cekim += x.cekim;
    t.iade += x.iade;
    t.tahsilat += x.tahsilat;
    t.bakiye += x.bakiye;
  }
  return [...m.values()];
}
