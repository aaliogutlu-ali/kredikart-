"use client";
import { useEffect, useState } from "react";
import { BOYUTLAR, PALETLER, temaDegiskenleri, temaTemizle, YAZI_TIPLERI, type Tema } from "@/lib/tema";

/** Tema paleti: seçim anında sayfaya uygulanır (önizleme), "Kaydet" ile kalıcı olur. */
export function TemaSecici({ eylem, tema }: { eylem: (f: FormData) => Promise<void>; tema: Tema | null }) {
  const [t, setT] = useState(temaTemizle(tema));
  useEffect(() => {
    const kok = document.documentElement;
    for (const [k, v] of Object.entries(temaDegiskenleri(t))) kok.style.setProperty(k, v);
  }, [t]);
  const p = t.palet === "ozel" ? { ana: t.ana, vurgu: t.vurgu } : PALETLER[t.palet];
  return (
    <form action={eylem} className="kutu">
      <input type="hidden" name="palet" value={t.palet} />
      <h3 style={{ marginTop: 0 }}>Renk paleti</h3>
      <div className="paletler" role="radiogroup" aria-label="Renk paleti">
        {Object.entries(PALETLER).map(([anahtar, x]) => (
          <button
            key={anahtar}
            type="button"
            role="radio"
            aria-checked={t.palet === anahtar}
            className={`palet ${t.palet === anahtar ? "secili" : ""}`}
            onClick={() => setT({ ...t, palet: anahtar, ana: x.ana, vurgu: x.vurgu })}
          >
            <span className="renkler">
              <span style={{ background: x.ana }} />
              <span style={{ background: x.vurgu }} />
            </span>
            {x.ad}
          </button>
        ))}
        <button
          type="button"
          role="radio"
          aria-checked={t.palet === "ozel"}
          className={`palet ${t.palet === "ozel" ? "secili" : ""}`}
          onClick={() => setT({ ...t, palet: "ozel" })}
        >
          <span className="renkler">
            <span style={{ background: t.ana }} />
            <span style={{ background: t.vurgu }} />
          </span>
          Özel renkler
        </button>
      </div>
      <div className="izgara" style={{ marginTop: 16 }}>
        <label>
          Ana renk (menü, düğmeler)
          <input
            type="color"
            name="ana"
            value={p.ana}
            onChange={(e) => setT({ ...t, palet: "ozel", ana: e.target.value, vurgu: p.vurgu })}
          />
        </label>
        <label>
          Vurgu rengi (çizgiler, uyarılar)
          <input
            type="color"
            name="vurgu"
            value={p.vurgu}
            onChange={(e) => setT({ ...t, palet: "ozel", vurgu: e.target.value, ana: p.ana })}
          />
        </label>
        <label>
          Yazı tipi
          <select name="yaziTipi" value={t.yaziTipi} onChange={(e) => setT({ ...t, yaziTipi: e.target.value })}>
            {Object.entries(YAZI_TIPLERI).map(([k, x]) => (
              <option key={k} value={k} style={{ fontFamily: x.css }}>
                {x.ad}
              </option>
            ))}
          </select>
        </label>
        <label>
          Yazı boyutu
          <select name="boyut" value={t.boyut} onChange={(e) => setT({ ...t, boyut: e.target.value })}>
            {Object.entries(BOYUTLAR).map(([k, x]) => (
              <option key={k} value={k}>
                {x.ad}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="soluk">Seçtiğiniz anda ekranda önizlenir. Tema sadece sizin hesabınıza uygulanır.</p>
      <div className="satir">
        <button type="submit">Temayı kaydet</button>
        <button
          type="button"
          className="ikincil"
          onClick={() => setT(temaTemizle(null))}
        >
          Varsayılana dön
        </button>
      </div>
    </form>
  );
}
