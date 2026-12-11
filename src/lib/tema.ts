// Kullanıcı teması: renk paleti, yazı tipi ve yazı boyutu. Saf fonksiyonlar (sunucu ve tarayıcıda çalışır).

export type Tema = { palet?: string; ana?: string; vurgu?: string; yaziTipi?: string; boyut?: string };

export const PALETLER: Record<string, { ad: string; ana: string; vurgu: string }> = {
  kurumsal: { ad: "Kurumsal (lacivert / kırmızı)", ana: "#2e2a85", vurgu: "#e31a37" },
  okyanus: { ad: "Okyanus", ana: "#0b5c8a", vurgu: "#f29f05" },
  orman: { ad: "Orman", ana: "#1d6b47", vurgu: "#d9822b" },
  murdum: { ad: "Mürdüm", ana: "#5b2a86", vurgu: "#e0457b" },
  grafit: { ad: "Grafit", ana: "#34414e", vurgu: "#e31a37" },
  bordo: { ad: "Bordo", ana: "#7a1f2b", vurgu: "#2e6fd1" },
  turkuaz: { ad: "Turkuaz", ana: "#0f766e", vurgu: "#e11d48" },
};

export const YAZI_TIPLERI: Record<string, { ad: string; css: string }> = {
  sistem: { ad: "Sistem (varsayılan)", css: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' },
  arial: { ad: "Arial", css: "Arial, Helvetica, sans-serif" },
  verdana: { ad: "Verdana (geniş, okunaklı)", css: "Verdana, Geneva, sans-serif" },
  tahoma: { ad: "Tahoma", css: "Tahoma, Verdana, sans-serif" },
  trebuchet: { ad: "Trebuchet MS", css: '"Trebuchet MS", Helvetica, sans-serif' },
  georgia: { ad: "Georgia (tırnaklı)", css: "Georgia, 'Times New Roman', serif" },
};

export const BOYUTLAR: Record<string, { ad: string; px: number }> = {
  kucuk: { ad: "Küçük", px: 14 },
  normal: { ad: "Normal", px: 15 },
  buyuk: { ad: "Büyük", px: 17 },
  cokbuyuk: { ad: "Çok büyük", px: 19 },
};

const HEX = /^#[0-9a-f]{6}$/i;

/** Girilen temayı geçerli değerlere indirger. */
export function temaTemizle(t: Tema | null | undefined): Required<Tema> {
  const palet = t?.palet && (PALETLER[t.palet] || t.palet === "ozel") ? t.palet : "kurumsal";
  const p = PALETLER[palet] ?? PALETLER.kurumsal;
  return {
    palet,
    ana: palet === "ozel" && t?.ana && HEX.test(t.ana) ? t.ana.toLowerCase() : p.ana,
    vurgu: palet === "ozel" && t?.vurgu && HEX.test(t.vurgu) ? t.vurgu.toLowerCase() : p.vurgu,
    yaziTipi: t?.yaziTipi && YAZI_TIPLERI[t.yaziTipi] ? t.yaziTipi : "sistem",
    boyut: t?.boyut && BOYUTLAR[t.boyut] ? t.boyut : "normal",
  };
}

function karistir(hex: string, hedef: [number, number, number], oran: number) {
  const r = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return (
    "#" +
    r
      .map((c, i) => Math.round(c + (hedef[i] - c) * oran))
      .map((c) => c.toString(16).padStart(2, "0"))
      .join("")
  );
}

/** Temanın CSS değişkenleri (globals.css'teki :root değerlerinin üzerine yazar). */
export function temaDegiskenleri(t: Tema | null | undefined): Record<string, string> {
  const x = temaTemizle(t);
  return {
    "--lacivert": x.ana,
    "--lacivert-koyu": karistir(x.ana, [0, 0, 0], 0.32),
    "--lacivert-acik": karistir(x.ana, [255, 255, 255], 0.9),
    "--kirmizi": x.vurgu,
    "--kirmizi-acik": karistir(x.vurgu, [255, 255, 255], 0.9),
    "--yazi-tipi": YAZI_TIPLERI[x.yaziTipi].css,
    "--yazi-boyu": `${BOYUTLAR[x.boyut].px}px`,
  };
}

export function temaCss(t: Tema | null | undefined): string {
  return `:root{${Object.entries(temaDegiskenleri(t))
    .map(([k, v]) => `${k}:${v}`)
    .join(";")}}`;
}
