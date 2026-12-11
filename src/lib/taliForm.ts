import "server-only";
import { metin } from "./eylem";
import type { TaliGirdisi } from "./servis";

export function taliFormunuOku(f: FormData): TaliGirdisi {
  return {
    ad: metin(f, "ad"),
    tur: metin(f, "tur") === "produktor" ? "produktor" : "tali",
    yetkili: metin(f, "yetkili"),
    telefon: metin(f, "telefon"),
    eposta: metin(f, "eposta"),
    notlar: metin(f, "notlar"),
    aktif: metin(f, "aktif") !== "0",
  };
}
