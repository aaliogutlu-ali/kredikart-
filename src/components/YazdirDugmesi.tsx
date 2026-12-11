"use client";
export function YazdirDugmesi() {
  return (
    <button type="button" className="ikincil yazdirma" onClick={() => window.print()}>
      Yazdır / PDF
    </button>
  );
}
