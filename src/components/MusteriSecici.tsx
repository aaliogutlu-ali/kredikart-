"use client";
import { useEffect, useState } from "react";

/** Müşteri adı girişi: kayıtlı müşteriler önerilir; listede olmayan ad yazılırsa yeni müşteri açılır. */
export function MusteriSecici({
  name,
  etiket,
  zorunlu = true,
  ilkDeger = "",
  yeniAcilir = true,
}: {
  name: string;
  etiket: string;
  zorunlu?: boolean;
  ilkDeger?: string;
  yeniAcilir?: boolean;
}) {
  const [q, setQ] = useState(ilkDeger);
  const [liste, setListe] = useState<{ id: number; ad: string }[]>([]);
  useEffect(() => {
    if (q.trim().length < 2 || /^\d+ - /.test(q)) return;
    const t = setTimeout(async () => {
      const r = await fetch(`/api/ara?tur=musteri&q=${encodeURIComponent(q.trim())}`);
      if (r.ok) setListe(await r.json());
    }, 250);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <label>
      {etiket}
      <input name={name} list={`${name}-liste`} required={zorunlu} value={q} onChange={(e) => setQ(e.target.value)} placeholder={zorunlu ? "Ad yazın veya listeden seçin" : "Tüm müşteriler"} />
      <datalist id={`${name}-liste`}>
        {liste.map((m) => (
          <option key={m.id} value={`${m.id} - ${m.ad}`} />
        ))}
      </datalist>
      {yeniAcilir && q.trim() && !/^\d+ - /.test(q) && <small className="soluk">Bu adla kayıtlı müşteri yoksa otomatik açılır.</small>}
    </label>
  );
}
