/**
 * Mengambil pesan error dari respons API untuk ditampilkan ke pengguna.
 *
 * Pesan dari server hanya dipakai bila memang pesan untuk pengguna (4xx / 503 dengan teks yang jelas).
 * Error server (5xx, termasuk halaman error nginx) diganti pesan umum "terjadi kendala pada sistem";
 * pesan 4xx yang kosong atau terlihat teknis diganti pesan cadangan sesuai konteks halaman.
 * Dengan begitu detail teknis tidak pernah tampil ke pengguna.
 */
const OFFLINE_MESSAGE = 'Koneksi internet terputus. Periksa jaringan Anda, lalu coba lagi.';
const SERVER_MESSAGE = 'Maaf, terjadi kendala pada sistem. Silakan coba lagi beberapa saat lagi.';
const TOO_LARGE_MESSAGE = 'Ukuran file terlalu besar. Perkecil ukuran file lalu coba unggah lagi.';
const TECHNICAL = /exception|smtp|jdbc|sql|hibernate|java\.|org\.|stack ?trace|nullpointer|constraint|must not|http failure|status code|undefined|\bnull\b|konfigurasi/i;

export function apiErrorMessage(err: any, fallback: string): string {
  if (!err) return fallback;
  const status: number = typeof err.status === 'number' ? err.status : -1;
  if (status === 0 || (typeof navigator !== 'undefined' && navigator.onLine === false)) return OFFLINE_MESSAGE;
  if (status === 413) return TOO_LARGE_MESSAGE;

  const body = err.error;
  const message = body && typeof body === 'object' && typeof body.message === 'string' ? body.message.trim() : '';
  // Server bermasalah (500/502/504, halaman error nginx, dll.): jangan menyuruh pengguna memeriksa isiannya.
  if (status >= 500 && !(status === 503 && message && !TECHNICAL.test(message))) return SERVER_MESSAGE;
  if (!message) return fallback;
  if (message.length > 300 || TECHNICAL.test(message)) return fallback;
  return message;
}
