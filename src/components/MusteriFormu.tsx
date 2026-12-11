import { tutarYaz } from "@/lib/para";

type M = {
  ad: string;
  tcknVkn: string | null;
  telefon: string;
  eposta: string;
  adres: string;
  notlar: string;
  acilisBakiye: number;
  taliId: number | null;
};

export type TaliSecenek = { id: number; ad: string; tur: "tali" | "produktor"; aktif: boolean };

export function MusteriFormu({
  eylem,
  m,
  yonetici,
  dugme,
  talilar,
  varsayilanTali,
}: {
  eylem: (f: FormData) => Promise<void>;
  m?: M;
  yonetici: boolean;
  dugme: string;
  talilar: TaliSecenek[];
  varsayilanTali?: number;
}) {
  // Pasif tali sadece müşteri zaten ona bağlıysa listede kalır.
  const secenekler = talilar.filter((t) => t.aktif || t.id === m?.taliId);
  return (
    <form action={eylem} className="kutu">
      <div className="izgara">
        <label>
          Ad soyad / unvan
          <input name="ad" required defaultValue={m?.ad} />
        </label>
        <label>
          TCKN / VKN
          <input name="tcknVkn" inputMode="numeric" defaultValue={m?.tcknVkn ?? ""} />
        </label>
        <label>
          Telefon
          <input name="telefon" defaultValue={m?.telefon} />
        </label>
        <label>
          E-posta
          <input name="eposta" type="email" defaultValue={m?.eposta} />
        </label>
        <label>
          Adres
          <input name="adres" defaultValue={m?.adres} />
        </label>
        <label>
          Not
          <input name="notlar" defaultValue={m?.notlar} />
        </label>
        {yonetici && (
          <label>
            Açılış bakiyesi (TL, müşterinin borcu)
            <input name="acilisBakiye" inputMode="decimal" defaultValue={m ? tutarYaz(m.acilisBakiye) : "0"} />
          </label>
        )}
      </div>
      <fieldset className="bolum">
        <legend>Portföy kaynağı</legend>
        <div className="izgara">
          <label>
            Müşteriyi getiren tali / prodüktör
            <select name="taliId" defaultValue={m ? (m.taliId ?? "") : (varsayilanTali ?? "")}>
              <option value="">Doğrudan (ofis müşterisi)</option>
              {secenekler.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.ad} · {t.tur === "produktor" ? "Prodüktör" : "Tali"}
                  {t.aktif ? "" : " (pasif)"}
                </option>
              ))}
            </select>
          </label>
        </div>
        {!talilar.length && (
          <p className="soluk">
            Henüz tali / prodüktör tanımlı değil. {yonetici ? <a href="/talilar">Tali / Prodüktör</a> : "Yönetici"}{" "}
            {yonetici ? "sayfasından ekleyebilirsiniz." : "ekleyebilir."}
          </p>
        )}
      </fieldset>
      <button type="submit">{dugme}</button>
    </form>
  );
}
