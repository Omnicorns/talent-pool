import { TalentSession } from '../../models/talent.models';

/**
 * Penyimpanan sesi kandidat.
 *
 * Disimpan di localStorage agar tetap login saat tautan dibuka di tab atau jendela baru
 * (sessionStorage hanya berlaku per tab). Sesi dihapus saat keluar atau saat token kedaluwarsa.
 */
const KEY = 'sarinahCandidateSession';

type StoredSession = TalentSession & { expiresAt?: number };

export function readCandidateSession(): TalentSession | null {
  try {
    let raw = localStorage.getItem(KEY);
    if (!raw) {
      // Sesi lama yang tersimpan per tab: pindahkan.
      raw = sessionStorage.getItem(KEY);
      if (raw) {
        localStorage.setItem(KEY, raw);
        sessionStorage.removeItem(KEY);
      }
    }
    if (!raw) return null;
    const session = JSON.parse(raw) as StoredSession;
    if (!session?.accessToken || (session.expiresAt && session.expiresAt <= Date.now())) {
      clearCandidateSession();
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

export function writeCandidateSession(session: TalentSession): void {
  const previous = readCandidateSession() as StoredSession | null;
  // expiresAt dihitung ulang hanya bila server memberi token baru.
  const tokenChanged = !previous || previous.accessToken !== session.accessToken;
  const expiresAt = tokenChanged
    ? (session.expiresIn ? Date.now() + session.expiresIn * 1000 : undefined)
    : previous?.expiresAt;
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...session, expiresAt }));
  } catch { /* penyimpanan browser tidak tersedia */ }
}

export function clearCandidateSession(): void {
  try { localStorage.removeItem(KEY); } catch { /* abaikan */ }
  try { sessionStorage.removeItem(KEY); } catch { /* abaikan */ }
}
