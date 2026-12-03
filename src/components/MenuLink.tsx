"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function MenuLink({ href, children }: { href: string; children: React.ReactNode }) {
  const yol = usePathname();
  const aktif =
    href === "/"
      ? yol === "/"
      : href === "/islemler"
        ? yol === "/islemler" || (yol.startsWith("/islemler/") && !yol.startsWith("/islemler/yeni"))
        : yol === href || yol.startsWith(href + "/");
  return (
    <Link href={href} className={aktif ? "aktif" : undefined} aria-current={aktif ? "page" : undefined}>
      {children}
    </Link>
  );
}
