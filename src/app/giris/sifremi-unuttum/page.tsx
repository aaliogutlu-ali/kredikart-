import Link from "next/link";
import { redirect } from "next/navigation";
import { Bildirim } from "@/components/Bildirim";
import { db } from "@/db";
import { uygulamaAdresi } from "@/lib/adres";
import { metin } from "@/lib/eylem";
import { epostaAyarli, epostaGonder, sifirlamaEpostasi } from "@/lib/eposta";
import { sifirlamaBaslat } from "@/lib/servis";
import type { SP } from "@/lib/tip";

const YANIT =
  "Bu e-posta adresi kayıtlıysa şifre sıfırlama bağlantısı gönderildi. Gelen kutunuzu (ve gereksiz klasörünü) kontrol edin; bağlantı 60 dakika geçerlidir.";

async function gonder(f: FormData) {
  "use server";
  if (!epostaAyarli())
    redirect(
      "/giris/sifremi-unuttum?hata=" +
        encodeURIComponent("E-posta gönderimi henüz ayarlanmadı. Şifrenizi yöneticiniz Kullanıcılar sayfasından yenileyebilir."),
    );
  const eposta = metin(f, "eposta");
  const r = await sifirlamaBaslat(db(), eposta);
  if (r) {
    const baglanti = `${await uygulamaAdresi()}/giris/sifre-sifirla?t=${r.token}`;
    try {
      await epostaGonder({ kime: r.eposta, ...sifirlamaEpostasi(r.ad, baglanti, r.sureDk) });
    } catch (e) {
      console.error("Sıfırlama e-postası gönderilemedi", e);
      redirect("/giris/sifremi-unuttum?hata=" + encodeURIComponent("E-posta gönderilemedi, biraz sonra tekrar deneyin."));
    }
  }
  // Adresin kayıtlı olup olmadığı belli edilmez.
  redirect("/giris/sifremi-unuttum?mesaj=" + encodeURIComponent(YANIT));
}

export default async function SifremiUnuttum({ searchParams }: { searchParams: SP }) {
  return (
    <div className="giris">
      <h1>Şifremi unuttum</h1>
      <Bildirim sp={await searchParams} />
      <form action={gonder} className="kutu" style={{ display: "grid", gap: 12 }}>
        <p className="soluk" style={{ margin: 0 }}>
          Kayıtlı e-posta adresinizi yazın. Size yeni şifre belirleyebileceğiniz, tek kullanımlık bir bağlantı gönderelim.
          Güvenlik gereği mevcut şifreniz e-postayla gönderilmez; şifreler sistemde okunamaz biçimde saklanır.
        </p>
        <label>
          E-posta
          <input name="eposta" type="email" required autoFocus />
        </label>
        <button type="submit">Sıfırlama bağlantısı gönder</button>
        <Link href="/giris">← Giriş ekranına dön</Link>
      </form>
    </div>
  );
}
