import type { Metadata } from "next";
import Link from "next/link";
import { MenuLink } from "@/components/MenuLink";
import { mevcutKullanici, oturumKapat } from "@/lib/oturum";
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
  return (
    <html lang="tr">
      <body>
        <header className="ust">
          <div className="ust-ic">
            <Link
              href="/"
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
                <span className="avatar" aria-hidden>
                  {k.ad.trim().charAt(0).toLocaleUpperCase("tr")}
                </span>
                <span className="kim">
                  <b>{k.ad}</b>
                  <small>{k.rol === "yonetici" ? "Yönetici" : "Çalışan"}</small>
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
                <MenuLink href="/">Pano</MenuLink>
                <MenuLink href="/islemler/yeni">Yeni işlem</MenuLink>
                <MenuLink href="/islemler">İşlemler</MenuLink>
                <MenuLink href="/kartlar">Kartlar</MenuLink>
                <MenuLink href="/musteriler">Müşteriler</MenuLink>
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
