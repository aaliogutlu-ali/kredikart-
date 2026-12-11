import type { Tali } from "@/lib/sorgu";

export function TaliFormu({ eylem, t, dugme }: { eylem: (f: FormData) => Promise<void>; t?: Tali; dugme: string }) {
  return (
    <form action={eylem} className="kutu">
      <div className="izgara">
        <label>
          Tür
          <select name="tur" defaultValue={t?.tur ?? "tali"}>
            <option value="tali">Tali acente</option>
            <option value="produktor">Prodüktör</option>
          </select>
        </label>
        <label>
          Ad / unvan
          <input name="ad" required defaultValue={t?.ad} />
        </label>
        <label>
          Yetkili kişi
          <input name="yetkili" defaultValue={t?.yetkili} />
        </label>
        <label>
          Telefon
          <input name="telefon" defaultValue={t?.telefon} />
        </label>
        <label>
          E-posta
          <input name="eposta" type="email" defaultValue={t?.eposta} />
        </label>
        <label>
          Not
          <input name="notlar" defaultValue={t?.notlar} />
        </label>
        <label>
          Durum
          <select name="aktif" defaultValue={t?.aktif === false ? "0" : "1"}>
            <option value="1">Aktif</option>
            <option value="0">Pasif (yeni müşteride seçilemez)</option>
          </select>
        </label>
      </div>
      <p />
      <button type="submit">{dugme}</button>
    </form>
  );
}
