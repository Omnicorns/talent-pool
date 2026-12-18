/**
 * ID acak untuk baris formulir (pendidikan, pengalaman, dll.).
 *
 * crypto.randomUUID() hanya tersedia di "secure context" (HTTPS atau localhost). Saat situs dibuka
 * lewat HTTP biasa (mis. http://10.0.7.43 atau domain sebelum SSL terpasang) fungsi itu tidak ada,
 * sehingga formulir gagal dibuat. crypto.getRandomValues() tersedia di HTTP maupun HTTPS.
 */
export function uid(): string {
  const c: Crypto | undefined = typeof crypto !== 'undefined' ? crypto : undefined;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  const bytes = new Uint8Array(16);
  if (c && typeof c.getRandomValues === 'function') c.getRandomValues(bytes);
  else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;   // versi 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80;   // varian RFC 4122
  const h = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
