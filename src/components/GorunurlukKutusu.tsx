"use client";
import { useOptimistic, useState, useTransition } from "react";
import { kartGorunurlukEylemi } from "@/app/_eylem/kart";

/** Yönetici için: kart çalışanlara görünsün mü? */
export function GorunurlukKutusu({ id, gorunur, etiket }: { id: number; gorunur: boolean; etiket: string }) {
  const [bekliyor, baslat] = useTransition();
  const [deger, setDeger] = useOptimistic(gorunur);
  const [hata, setHata] = useState<string | null>(null);
  return (
    <label className="onay" title="İşaretliyse kart çalışanların ekranlarında görünür">
      <input
        type="checkbox"
        checked={deger}
        disabled={bekliyor}
        aria-label={`${etiket} çalışanlara görünsün`}
        onChange={(e) => {
          const yeni = e.target.checked;
          baslat(async () => {
            setDeger(yeni);
            setHata(await kartGorunurlukEylemi(id, yeni));
          });
        }}
      />
      {hata && <span className="eksi">{hata}</span>}
    </label>
  );
}
