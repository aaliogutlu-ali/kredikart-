import { eq } from "drizzle-orm";
import { Bildirim } from "@/components/Bildirim";
import { TemaSecici } from "@/components/TemaSecici";
import { db } from "@/db";
import { kullanicilar } from "@/db/schema";
import { calistir, metin } from "@/lib/eylem";
import { epostaAyarli, epostaGonder, sifreDegistiEpostasi } from "@/lib/eposta";
import { kullaniciGerekli } from "@/lib/oturum";
import { IsHatasi, sifreDegistir, temaKaydet } from "@/lib/servis";
import type { SP } from "@/lib/tip";

export const dynamic = "force-dynamic";

async function temaKaydetEylem(f: FormData) {
  "use server";
  const k = await kullaniciGerekli();
  await calistir(
    () =>
      temaKaydet(db(), k, {
        palet: metin(f, "palet"),
        ana: metin(f, "ana"),
        vurgu: metin(f, "vurgu"),
        yaziTipi: metin(f, "yaziTipi"),
        boyut: metin(f, "boyut"),
      }),
    "/profil",
    () => ({ yol: "/profil", mesaj: "Tema kaydedildi." }),
  );
}

async function sifreDegistirEylem(f: FormData) {
  "use server";
  const k = await kullaniciGerekli();
  await calistir(
    async () => {
      // Onay 1: mevcut şifre. Onay 2: yeni şifre iki kez aynı. Onay kutusu da işaretlenmeli.
      if (metin(f, "onay") !== "1") throw new IsHatasi("Şifre değişikliğini onaylamak için kutuyu işaretleyin.");
      const u = await sifreDegistir(db(), k, {
        mevcut: String(f.get("mevcut") ?? ""),
        yeni: String(f.get("yeni") ?? ""),
        yeniTekrar: String(f.get("yeniTekrar") ?? ""),
      });
      if (epostaAyarli()) {
        try {
          await epostaGonder({ kime: u.eposta, ...sifreDegistiEpostasi(u.ad) });
        } catch (e) {
          console.error("Şifre değişikliği e-postası gönderilemedi", e);
        }
      }
    },
    "/profil",
    () => ({ yol: "/profil", mesaj: "Şifreniz değiştirildi." }),
  );
}

export default async function Profil({ searchParams }: { searchParams: SP }) {
  const k = await kullaniciGerekli();
  const [u] = await db()
    .select({ ad: kullanicilar.ad, eposta: kullanicilar.eposta, rol: kullanicilar.rol, tema: kullanicilar.tema })
    .from(kullanicilar)
    .where(eq(kullanicilar.id, k.id));
  return (
    <>
      <h1>Profilim</h1>
      <Bildirim sp={await searchParams} />
      <div className="kutu">
        <b>{u.ad}</b>
        <div className="soluk">
          {u.eposta} · {u.rol === "yonetici" ? "Yönetici" : "Çalışan"}
        </div>
      </div>

      <h2>Görünüm (tema paleti)</h2>
      <TemaSecici eylem={temaKaydetEylem} tema={u.tema} />

      <h2 id="sifre">Şifre değiştir</h2>
      <form action={sifreDegistirEylem} className="kutu">
        <p className="soluk" style={{ marginTop: 0 }}>
          Güvenlik için iki onay istenir: önce mevcut şifreniz doğrulanır, sonra yeni şifrenizi iki kez aynı yazmanız
          gerekir. Yeni şifre en az 8 karakter olmalı, harf ve rakam içermeli.
        </p>
        <div className="izgara">
          <label>
            1. onay: mevcut şifre
            <input name="mevcut" type="password" required autoComplete="current-password" />
          </label>
          <label>
            Yeni şifre
            <input name="yeni" type="password" required minLength={8} autoComplete="new-password" />
          </label>
          <label>
            2. onay: yeni şifre (tekrar)
            <input name="yeniTekrar" type="password" required minLength={8} autoComplete="new-password" />
          </label>
        </div>
        <label className="onay" style={{ margin: "16px 0", gap: 10 }}>
          <input type="checkbox" name="onay" value="1" required />
          Şifremi değiştirmek istediğimi onaylıyorum.
        </label>
        <button type="submit">Şifreyi değiştir</button>
      </form>
    </>
  );
}
