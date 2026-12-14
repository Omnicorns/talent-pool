import { Injectable, NgZone } from '@angular/core';
import { SiteLanguage, setDictionary, startTranslator, translate } from './translator';
import { EN } from './en';
import { setLocale } from '../../shared/labels';

const PREFERENCE_KEY = 'sarinahSiteLanguage';

/**
 * Bahasa tampilan situs kandidat. Bawaannya diatur dari back office; pengunjung dapat memilih sendiri
 * lewat tombol ID/EN di header, dan pilihan itu disimpan di browser pengunjung.
 */
@Injectable({ providedIn: 'root' })
export class I18nService {
  language: SiteLanguage = 'id';

  constructor(private zone: NgZone) {}

  /** Dipanggil sekali saat aplikasi mulai, sebelum halaman pertama dirender. */
  apply(siteDefault: string | null | undefined): void {
    const language = readPreference() ?? siteDefault;
    this.language = language === 'en' ? 'en' : 'id';
    setLocale(this.language);
    setDictionary(EN);
    // Di luar zona Angular agar perubahan DOM dari penerjemah tidak memicu change detection berulang.
    this.zone.runOutsideAngular(() => startTranslator(this.language));
  }

  /** Pilihan bahasa pengunjung. Halaman dimuat ulang agar seluruh teks dirender ulang dalam bahasa baru. */
  choose(language: SiteLanguage): void {
    if (language === this.language) return;
    try { localStorage.setItem(PREFERENCE_KEY, language); } catch { /* penyimpanan browser tidak tersedia */ }
    location.reload();
  }

  /** Untuk teks yang dibuat di kode (mis. window.alert). */
  t(text: string): string {
    return translate(text);
  }
}

function readPreference(): SiteLanguage | null {
  try {
    const value = localStorage.getItem(PREFERENCE_KEY);
    return value === 'en' || value === 'id' ? value : null;
  } catch {
    return null;
  }
}
