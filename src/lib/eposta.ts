import "server-only";
import nodemailer from "nodemailer";

/**
 * E-posta gönderimi. İki yoldan biri ayarlanır (Vercel ortam değişkenleri):
 *  - Resend: RESEND_API_KEY + EPOSTA_GONDEREN (ör. "Kart Takip <bildirim@alanadiniz.com>")
 *  - SMTP (şirket e-posta hesabı): SMTP_HOST, SMTP_PORT, SMTP_KULLANICI, SMTP_SIFRE + EPOSTA_GONDEREN
 */
export function epostaAyarli() {
  return !!process.env.EPOSTA_GONDEREN && (!!process.env.RESEND_API_KEY || !!process.env.SMTP_HOST);
}

export async function epostaGonder(g: { kime: string; konu: string; metin: string; html: string }) {
  const gonderen = process.env.EPOSTA_GONDEREN;
  if (!gonderen || !epostaAyarli()) throw new Error("E-posta gönderimi ayarlı değil.");
  if (process.env.RESEND_API_KEY) {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: gonderen, to: [g.kime], subject: g.konu, text: g.metin, html: g.html }),
    });
    if (!r.ok) throw new Error(`E-posta gönderilemedi (${r.status}): ${await r.text()}`);
    return;
  }
  const port = Number(process.env.SMTP_PORT || 587);
  const t = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: process.env.SMTP_KULLANICI ? { user: process.env.SMTP_KULLANICI, pass: process.env.SMTP_SIFRE } : undefined,
  });
  await t.sendMail({ from: gonderen, to: g.kime, subject: g.konu, text: g.metin, html: g.html });
}

const kacis = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export function sifirlamaEpostasi(ad: string, baglanti: string, sureDk: number) {
  const metin = `Merhaba ${ad},

Kredi Kartı Takip uygulaması için şifre sıfırlama isteği aldık. Yeni şifrenizi belirlemek için bağlantıyı açın:

${baglanti}

Bağlantı ${sureDk} dakika geçerlidir ve bir kez kullanılabilir. Bu isteği siz yapmadıysanız bu e-postayı dikkate almayın; şifreniz değişmez.`;
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#1b1d2e;max-width:520px">
<p>Merhaba ${kacis(ad)},</p>
<p>Kredi Kartı Takip uygulaması için şifre sıfırlama isteği aldık. Yeni şifrenizi belirlemek için aşağıdaki düğmeye basın:</p>
<p><a href="${kacis(baglanti)}" style="display:inline-block;background:#2e2a85;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">Yeni şifre belirle</a></p>
<p style="color:#5f6478;font-size:13px">Bağlantı ${sureDk} dakika geçerlidir ve bir kez kullanılabilir. Bu isteği siz yapmadıysanız bu e-postayı dikkate almayın; şifreniz değişmez.</p>
</div>`;
  return { konu: "Şifre sıfırlama bağlantınız", metin, html };
}

export function sifreDegistiEpostasi(ad: string) {
  const metin = `Merhaba ${ad},\n\nKredi Kartı Takip hesabınızın şifresi az önce değiştirildi. Bu değişikliği siz yapmadıysanız hemen yöneticinize haber verin.`;
  return {
    konu: "Şifreniz değiştirildi",
    metin,
    html: `<div style="font-family:Arial,sans-serif;font-size:15px">${kacis(metin).replace(/\n/g, "<br>")}</div>`,
  };
}
