import "server-only";
import { bugun } from "./hesap";
import type { Gorunum, RaporTuru } from "./raporVeri";

type Sp = Record<string, string | string[] | undefined>;
const tek = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
const tarihMi = (t: string) => /^\d{4}-\d{2}-\d{2}$/.test(t);

export function raporParametreleri(sp: Sp) {
  const tur: RaporTuru = tek(sp.tur) === "musteri" ? "musteri" : tek(sp.tur) === "tali" ? "tali" : "kart";
  const gorunum: Gorunum = tek(sp.gorunum) === "detay" ? "detay" : "ozet";
  const b = bugun();
  const baslangic = tarihMi(tek(sp.baslangic)) ? tek(sp.baslangic) : `${b.slice(0, 8)}01`;
  const bitis = tarihMi(tek(sp.bitis)) ? tek(sp.bitis) : b;
  // Müşteri seçimi "12 - Ad" biçiminde gelebilir.
  const ham = tek(sp.musteri) || tek(sp.id);
  const sayi = /^(\d+)/.exec(ham.trim());
  const id = ham.trim() === "" ? undefined : sayi ? Number(sayi[1]) : undefined;
  return { tur, gorunum, baslangic, bitis, id, musteriMetni: tek(sp.musteri) };
}

export function raporSorgusu(p: { tur: string; gorunum: string; baslangic: string; bitis: string; id?: number }, ek: Record<string, string> = {}) {
  const q = new URLSearchParams({ tur: p.tur, gorunum: p.gorunum, baslangic: p.baslangic, bitis: p.bitis, ...ek });
  if (p.id !== undefined && !("id" in ek)) q.set("id", String(p.id));
  return q.toString();
}
