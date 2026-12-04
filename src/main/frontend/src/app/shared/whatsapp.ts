/**
 * Tautan chat WhatsApp (wa.me) dari nomor yang diisi kandidat.
 * Nomor lokal "08…" diubah ke format internasional "628…"; "+62…"/"62…" dipakai apa adanya.
 * Mengembalikan null bila nomornya tidak valid.
 */
export function whatsappLink(phone: string | null | undefined, message?: string): string | null {
  let digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return null;
  if (digits.startsWith('0')) digits = '62' + digits.slice(1);
  else if (digits.startsWith('8')) digits = '62' + digits;
  if (digits.length < 9 || digits.length > 15) return null;
  return `https://wa.me/${digits}` + (message ? `?text=${encodeURIComponent(message)}` : '');
}
