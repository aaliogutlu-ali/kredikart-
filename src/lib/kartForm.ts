import "server-only";
import { metin, tamSayi, tutar } from "./eylem";
import { sayiNormallestir } from "./para";
import { IsHatasi, type KartGirdisi } from "./servis";

/**
 * Kart formunu okur. Formda kartın o günkü kullanılabilir limiti girilir;
 * toplam limit − kullanılabilir limit = kartın ödenecek borcu (açılış borcu) olarak saklanır.
 */
export function kartFormunuOku(f: FormData): KartGirdisi {
  const limit = tutar(f, "limit", "Limit");
  const bos = !metin(f, "kullanilabilirLimit");
  const kullanilabilir = bos ? limit : tutar(f, "kullanilabilirLimit", "Kullanılabilir limit");
  if (kullanilabilir > limit) throw new IsHatasi("Kullanılabilir limit toplam limitten büyük olamaz.");
  return {
    sahipTuru: metin(f, "sahipTuru") === "sahis" ? "sahis" : "sirket",
    sahipAdi: metin(f, "sahipAdi"),
    banka: metin(f, "banka"),
    kartAdi: metin(f, "kartAdi"),
    ilk4: metin(f, "ilk4"),
    son4: metin(f, "son4"),
    limit,
    kesimGunu: tamSayi(f, "kesimGunu"),
    sonOdemeGunSayisi: tamSayi(f, "sonOdemeGunSayisi"),
    asgariOran: sayiNormallestir(metin(f, "asgariOran")) ?? "x",
    acilisKullanilmis: limit - kullanilabilir,
    aktif: metin(f, "aktif") !== "0",
  };
}
