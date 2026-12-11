import type { Metadata } from "next";
import Link from "next/link";
import { MenuLink } from "@/components/MenuLink";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { kullanicilar } from "@/db/schema";
import { anaSayfa, mevcutKullanici, oturumKapat } from "@/lib/oturum";
import { temaCss } from "@/lib/tema";
import { redirect } from "next/navigation";
import "./globals.css";

export const metadata: Metadata = { title: "Kredi Kartı Takip" };

async function cikis() {
  "use server";
  await oturumKapat();
  redirect("/giris");
}

export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const k = await mevcutKullanici();
  const tema = k
    ? (await db().select({ tema: kullanicilar.tema }).from(kullanicilar).where(eq(kullanicilar.id, k.id)))[0]?.tema
    : null;
  return (
    <html lang="tr">
      <head>{tema && <style id="kullanici-temasi">{temaCss(tema)}</style>}</head>
      <body>
        <header className="ust">
          <div className="ust-ic">
            <Link
              href={k ? anaSayfa(k) : "/"}
              className="logo"
              aria-label="Sakarya Tuna · Kart Takip ana sayfa"
            >
              <img
                src="/sakarya-tuna-logo.jpg"
                alt="Sakarya Tuna Sigorta"
                width={159}
                height={40}
              />
              <span>Kredi Kartı Takip</span>
            </Link>
            {k && (
              <div className="kullanici">
                <Link href="/profil" className="avatar" title="Profilim" aria-label="Profilim">
                  {k.ad.trim().charAt(0).toLocaleUpperCase("tr")}
                </Link>
                <span className="kim">
                  <b>{k.ad}</b>
                  <small>{k.rol === "yonetici" ? "Yönetici" : "Çalışan"}</small>
                  <Link href="/profil">Profilim</Link>
                </span>
                <form action={cikis}>
                  <button className="ikincil kucuk" type="submit">
                    Çıkış
                  </button>
                </form>
              </div>
            )}
          </div>
          {k && (
            <nav className="menu" aria-label="Ana menü">
              <div className="menu-ic">
                {k.rol === "yonetici" && <MenuLink href="/">Pano</MenuLink>}
                <MenuLink href="/islemler/yeni">Yeni işlem</MenuLink>
                <MenuLink href="/islemler">İşlemler</MenuLink>
                <MenuLink href="/kartlar">Kartlar</MenuLink>
                <MenuLink href="/musteriler">Müşteriler</MenuLink>
                <MenuLink href="/talilar">Tali / Prodüktör</MenuLink>
                <MenuLink href="/raporlar">Raporlar</MenuLink>
                {k.rol === "yonetici" && (
                  <>
                    <span className="ayrac" aria-hidden />
                    <MenuLink href="/acilis">Açılış bakiyeleri</MenuLink>
                    <MenuLink href="/kullanicilar">Kullanıcılar</MenuLink>
                    <MenuLink href="/kayitlar">Değişiklik kaydı</MenuLink>
                  </>
                )}
              </div>
            </nav>
          )}
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
