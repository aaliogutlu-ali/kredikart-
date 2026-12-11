import Link from "next/link";
import { redirect } from "next/navigation";
import { Bildirim } from "@/components/Bildirim";
import { db } from "@/db";
import { IsHatasi, sifirlamaGecerli, sifirlamaTamamla } from "@/lib/servis";
import { tek, type SP } from "@/lib/tip";

async function kaydet(token: string, f: FormData) {
  "use server";
  try {
    await sifirlamaTamamla(db(), token, String(f.get("yeni") ?? ""), String(f.get("yeniTekrar") ?? ""));
  } catch (e) {
    if (e instanceof IsHatasi)
      redirect(`/giris/sifre-sifirla?t=${encodeURIComponent(token)}&hata=${encodeURIComponent(e.message)}`);
    throw e;
  }
  redirect("/giris?mesaj=" + encodeURIComponent("Şifreniz yenilendi. Yeni şifrenizle giriş yapabilirsiniz."));
}

export default async function SifreSifirla({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const token = tek(sp.t);
  const gecerli = await sifirlamaGecerli(db(), token);
  return (
    <div className="giris">
      <h1>Yeni şifre belirle</h1>
      <Bildirim sp={sp} />
      {gecerli ? (
        <form action={kaydet.bind(null, token)} className="kutu" style={{ display: "grid", gap: 12 }}>
          <p className="soluk" style={{ margin: 0 }}>En az 8 karakter; harf ve rakam içermeli.</p>
          <label>
            Yeni şifre
            <input name="yeni" type="password" required minLength={8} autoComplete="new-password" autoFocus />
          </label>
          <label>
            Yeni şifre (tekrar)
            <input name="yeniTekrar" type="password" required minLength={8} autoComplete="new-password" />
          </label>
          <button type="submit">Şifreyi kaydet</button>
        </form>
      ) : (
        <div className="kutu">
          Bağlantının süresi dolmuş veya daha önce kullanılmış.{" "}
          <Link href="/giris/sifremi-unuttum">Yeni bağlantı isteyin.</Link>
        </div>
      )}
    </div>
  );
}
