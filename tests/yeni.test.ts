import { PGlite } from "@electric-sql/pglite";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, describe, expect, it } from "vitest";
import type { Db } from "@/db";
import * as schema from "@/db/schema";
import { cariHareketleri, kartHareketleri, kartRaporu, musteriRaporu, taliRaporu } from "@/lib/rapor";
import {
  islemEkle,
  kartEkle,
  kartGorunurlukDegistir,
  kullaniciEkle,
  musteriEkle,
  musteriGuncelle,
  odemeEkle,
  policeVeMusteriEkle,
  sifirlamaBaslat,
  sifirlamaGecerli,
  sifirlamaTamamla,
  sifreDegistir,
  tahsilatEkle,
  taliEkle,
  taliGuncelle,
  temaKaydet,
  type Oturum,
} from "@/lib/servis";
import { islemListesi, kartOzeti, musteriListesi, taliListesi } from "@/lib/sorgu";
import { temaCss, temaTemizle } from "@/lib/tema";

let db: Db;
let yon: Oturum;
let cal: Oturum;
let kartId: number;
let gizliKart: number;

const kart = {
  sahipTuru: "sirket" as const,
  sahipAdi: "Örnek Ltd.",
  banka: "X Bankası",
  kartAdi: "",
  ilk4: "5400",
  son4: "1111",
  limit: 10_000_000,
  kesimGunu: 15,
  sonOdemeGunSayisi: 10,
  asgariOran: "20",
  // Formda kullanılabilir 8.000 TL girildi: borç = 10.000 − 8.000
  acilisKullanilmis: 200_000 * 10,
  aktif: true,
};
const temel = { paraBirimi: "TRY", dovizTutar: null, kur: null, aciklama: "", taksitSayisi: 1, tur: "cekim" as const };
const bos = { tcknVkn: "", telefon: "", eposta: "", adres: "", notlar: "" };

beforeAll(async () => {
  db = drizzle(new PGlite(), { schema }) as unknown as Db;
  await migrate(db as never, { migrationsFolder: "./drizzle" });
  const h = await bcrypt.hash("eskiSifre1", 4);
  yon = { id: await kullaniciEkle(db, null, { ad: "Yön", eposta: "y@o.com", sifreHash: h, rol: "yonetici" }), ad: "Yön", rol: "yonetici" };
  cal = { id: await kullaniciEkle(db, yon, { ad: "Çal", eposta: "c@o.com", sifreHash: h, rol: "calisan" }), ad: "Çal", rol: "calisan" };
  kartId = await kartEkle(db, yon, kart);
  gizliKart = await kartEkle(db, yon, { ...kart, son4: "2222", acilisKullanilmis: 0 });
});

describe("kart: kullanılabilir limit ve görünürlük", () => {
  it("açılış borcu = limit − kullanılabilir", async () => {
    const o = (await kartOzeti(db, kartId))!;
    expect(o.kullanilabilir).toBe(8_000_000);
    expect(o.kullanilan).toBe(2_000_000);
  });

  it("çalışan görünürlüğü değiştiremez; gizli karta işlem giremez", async () => {
    await expect(kartGorunurlukDegistir(db, cal, gizliKart, false)).rejects.toThrow("yönetici");
    await kartGorunurlukDegistir(db, yon, gizliKart, false);
    const [k] = await db.select().from(schema.kartlar).where(eq(schema.kartlar.id, gizliKart));
    expect(k.calisanaGorunur).toBe(false);
    const g = { ...temel, kartId: gizliKart, tarih: "2026-12-01", tutar: 1000, kalemler: [{ policeNo: "Y-0", musteriAdi: "X", tutar: 1000 }] };
    await expect(islemEkle(db, cal, g)).rejects.toThrow("giremezsiniz");
    await expect(odemeEkle(db, cal, { kartId: gizliKart, tur: "serbest", ekstreTarihi: null, tarih: "2026-12-01", tutar: 100, aciklama: "" })).rejects.toThrow("bulunamadı");
    // Yönetici girebilir; çalışan listesinde görünmez.
    const r = await islemEkle(db, yon, { ...g, kalemler: [{ policeNo: "Y-0", musteriAdi: "Gizli Müşteri", tutar: 1000 }] });
    expect((await islemListesi(db, { sadeceGorunur: true })).some((x) => x.id === r.id)).toBe(false);
    expect((await islemListesi(db, {})).some((x) => x.id === r.id)).toBe(true);
    expect((await kartRaporu(db, { baslangic: "2026-01-01", bitis: "2026-12-31" }, true)).map((x) => x.id)).toEqual([kartId]);
  });
});

describe("otomatik müşteri ve poliçe kaydı", () => {
  it("kayıtsız poliçe + kayıtsız müşteri: ikisi de açılır", async () => {
    const r = await islemEkle(db, cal, {
      ...temel,
      kartId,
      tarih: "2026-12-02",
      tutar: 300_000,
      kalemler: [{ policeNo: "P-100", musteriAdi: "  Mehmet   Yılmaz ", tutar: 300_000 }],
    });
    expect(r.yeniMusteriler).toEqual(["Mehmet Yılmaz"]);
    expect(r.yeniPoliceler).toEqual(["P-100"]);
    const m = (await musteriListesi(db, "Mehmet"))[0];
    expect(m.bakiye).toBe(300_000);
  });

  it("aynı ad tekrar yazılınca yeni müşteri açılmaz; kayıtlı poliçede müşteri yazmak gerekmez", async () => {
    const r = await islemEkle(db, cal, {
      ...temel,
      kartId,
      tarih: "2026-12-03",
      tutar: 200_000,
      kalemler: [
        { policeNo: "P-101", musteriAdi: "mehmet yılmaz", tutar: 100_000 },
        { policeNo: "P-100", tutar: 100_000 },
      ],
    });
    expect(r.yeniMusteriler).toEqual([]);
    expect(r.yeniPoliceler).toEqual(["P-101"]);
    expect((await musteriListesi(db, "Mehmet")).length).toBe(1);
  });

  it("kayıtsız poliçede müşteri adı yoksa hata verir ve hiçbir şey kaydetmez", async () => {
    await expect(
      islemEkle(db, cal, { ...temel, kartId, tarih: "2026-12-03", tutar: 100, kalemler: [{ policeNo: "P-999", tutar: 100 }] }),
    ).rejects.toThrow("müşteri adını");
    const p = await db.select().from(schema.policeler).where(eq(schema.policeler.policeNo, "P-999"));
    expect(p.length).toBe(0);
  });

  it("işlem hatalıysa otomatik açılan müşteri de geri alınır", async () => {
    await expect(
      islemEkle(db, cal, {
        ...temel,
        kartId,
        tarih: "2026-12-03",
        tutar: 200,
        kalemler: [
          { policeNo: "P-200", musteriAdi: "Geri Alınacak", tutar: 100 },
          { policeNo: "P-998", tutar: 100 },
        ],
      }),
    ).rejects.toThrow();
    expect((await musteriListesi(db, "Geri Alınacak")).length).toBe(0);
  });

  it("müşteriler sayfasından poliçe eklerken müşteri yoksa açılır", async () => {
    const r = await policeVeMusteriEkle(db, cal, {
      policeNo: "P-300",
      musteriAdi: "Zeynep Kaya",
      sigortaSirketi: "",
      brans: "Kasko",
      baslangic: null,
      bitis: null,
      prim: null,
    });
    expect(r.yeniMusteri).toBe(true);
    const r2 = await policeVeMusteriEkle(db, cal, { policeNo: "P-301", musteriId: r.musteriId, sigortaSirketi: "", brans: "", baslangic: null, bitis: null, prim: null });
    expect(r2).toMatchObject({ musteriId: r.musteriId, yeniMusteri: false });
    await expect(policeVeMusteriEkle(db, cal, { policeNo: "P-300", musteriAdi: "A", sigortaSirketi: "", brans: "", baslangic: null, bitis: null, prim: null })).rejects.toThrow("zaten");
  });
});

describe("tali / prodüktör ve raporlar", () => {
  let tali: number;
  let musteri: number;
  it("tali sadece yönetici tarafından eklenir; müşteriye portföy kaynağı atanır", async () => {
    const g = { ad: "Ada Tali", tur: "tali" as const, yetkili: "", telefon: "", eposta: "", notlar: "", aktif: true };
    await expect(taliEkle(db, cal, g)).rejects.toThrow("yönetici");
    tali = await taliEkle(db, yon, g);
    await expect(taliEkle(db, yon, { ...g, ad: "ada tali" })).rejects.toThrow("zaten");
    await taliGuncelle(db, yon, tali, { ...g, tur: "produktor" });
    musteri = await musteriEkle(db, cal, { ...bos, ad: "Talili Müşteri", taliId: tali });
    await expect(musteriEkle(db, cal, { ...bos, ad: "Hatalı", taliId: 9999 })).rejects.toThrow("tali");
    await islemEkle(db, yon, { ...temel, kartId, tarih: "2026-12-04", tutar: 50_000, kalemler: [{ musteriId: musteri, tutar: 50_000 }] });
    await tahsilatEkle(db, cal, { musteriId: musteri, tarih: "2026-12-05", tutar: 20_000, yontem: "nakit", aciklama: "" });
    const { liste, dogrudan } = await taliListesi(db);
    expect(liste[0]).toMatchObject({ ad: "Ada Tali", tur: "produktor", adet: 1, bakiye: 30_000 });
    expect(dogrudan.adet).toBeGreaterThan(0);
    expect((await musteriListesi(db, "", 100, tali)).map((x) => x.ad)).toEqual(["Talili Müşteri"]);
  });

  it("kart, müşteri ve tali raporları doğru toplar", async () => {
    const d = { baslangic: "2026-12-01", bitis: "2026-12-31" };
    const kr = (await kartRaporu(db, d, false)).find((x) => x.id === kartId)!;
    expect(kr).toMatchObject({ islemAdedi: 3, cekim: 550_000, iade: 0 });
    expect(kr.odenecekBorc).toBe(2_000_000 + 550_000);
    const kh = await kartHareketleri(db, d, kartId, false);
    expect(kh.reduce((s, x) => s + x.tutar, 0)).toBe(550_000);

    const mr = await musteriRaporu(db, d);
    expect(mr.find((x) => x.id === musteri)).toMatchObject({ cekim: 50_000, tahsilat: 20_000, bakiye: 30_000, tali: "Ada Tali" });
    expect(mr.find((x) => x.ad === "Mehmet Yılmaz")).toMatchObject({ cekim: 500_000, tali: null });

    const tr = await taliRaporu(db, d);
    expect(tr.find((x) => x.id === tali)).toMatchObject({ musteriSayisi: 1, cekim: 50_000, tahsilat: 20_000, bakiye: 30_000 });
    expect(tr.find((x) => x.id === 0)!.cekim).toBe(500_000 + 1000);

    const ch = await cariHareketleri(db, d, { taliId: tali });
    expect(ch.map((x) => [x.borc, x.alacak])).toEqual([
      [50_000, 0],
      [0, 20_000],
    ]);
    // Dönem dışı tarih hiçbir şey getirmez.
    expect((await cariHareketleri(db, { baslangic: "2025-01-01", bitis: "2025-01-31" }, {})).length).toBe(0);
  });

  it("müşteri güncellemesinde portföy kaynağı kaldırılabilir", async () => {
    await musteriGuncelle(db, cal, musteri, { ...bos, ad: "Talili Müşteri", taliId: null });
    expect((await musteriListesi(db, "", 100, tali)).length).toBe(0);
  });
});

describe("profil: tema ve şifre", () => {
  it("tema temizlenir ve kaydedilir", async () => {
    expect(temaTemizle({ palet: "ozel", ana: "#123456", vurgu: "kirmizi", yaziTipi: "yok" })).toMatchObject({
      ana: "#123456",
      vurgu: "#e31a37",
      yaziTipi: "sistem",
    });
    expect(temaCss({ palet: "orman" })).toContain("--lacivert:#1d6b47");
    await temaKaydet(db, cal, { palet: "okyanus", boyut: "buyuk" });
    const [u] = await db.select().from(schema.kullanicilar).where(eq(schema.kullanicilar.id, cal.id));
    expect(u.tema).toMatchObject({ palet: "okyanus", boyut: "buyuk" });
  });

  it("şifre değişimi iki onay ister", async () => {
    const g = { mevcut: "eskiSifre1", yeni: "yeniSifre2", yeniTekrar: "yeniSifre2" };
    await expect(sifreDegistir(db, cal, { ...g, mevcut: "yanlis" })).rejects.toThrow("Mevcut şifre");
    await expect(sifreDegistir(db, cal, { ...g, yeniTekrar: "baska1234" })).rejects.toThrow("aynı değil");
    await expect(sifreDegistir(db, cal, { ...g, yeni: "kisa1", yeniTekrar: "kisa1" })).rejects.toThrow("8");
    await sifreDegistir(db, cal, g);
    const [u] = await db.select().from(schema.kullanicilar).where(eq(schema.kullanicilar.id, cal.id));
    expect(await bcrypt.compare("yeniSifre2", u.sifreHash)).toBe(true);
  });

  it("şifre sıfırlama bağlantısı tek kullanımlıktır", async () => {
    expect(await sifirlamaBaslat(db, "yok@o.com")).toBeNull();
    const r = (await sifirlamaBaslat(db, " Y@O.com "))!;
    expect(r.token.length).toBeGreaterThan(30);
    expect(await sifirlamaBaslat(db, "y@o.com")).toBeNull(); // 2 dakika içinde tekrar istenemez
    expect(await sifirlamaGecerli(db, r.token)).not.toBeNull();
    expect(await sifirlamaGecerli(db, "sahte")).toBeNull();
    await expect(sifirlamaTamamla(db, r.token, "Abcdefg1", "Abcdefg2")).rejects.toThrow("aynı değil");
    await sifirlamaTamamla(db, r.token, "Abcdefg1", "Abcdefg1");
    await expect(sifirlamaTamamla(db, r.token, "Abcdefg1", "Abcdefg1")).rejects.toThrow("süresi");
    const [u] = await db.select().from(schema.kullanicilar).where(eq(schema.kullanicilar.id, yon.id));
    expect(await bcrypt.compare("Abcdefg1", u.sifreHash)).toBe(true);
  });
});
