import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, catchError, map, of, shareReplay, tap } from 'rxjs';
import { addTranslations } from '../../i18n/translator';
import { API_BASE, APP_BASE } from './api-base';
import {
  DEFAULT_CONTENT, DEFAULT_FAQ, DEFAULT_HERO, DEFAULT_HERO_IMAGE, DEFAULT_LIFE_HEADING, DEFAULT_LIFE_IMAGES,
  DEFAULT_LIFE_PROGRAMS, DEFAULT_VALUES, DEFAULT_VALUES_STYLE, DEFAULT_VISUAL, DEFAULT_CTA, DEFAULT_FAQ_HEADING, DEFAULT_HEADER, DEFAULT_FOOTER, DEFAULT_LOGIN, DEFAULT_PARTNER_LOGO, DEFAULT_BRAND_LOGO, DEFAULT_LOGIN_IMAGE,
} from '../../../features/public/site-defaults';

export interface LandingProgram { key: string; title: string; description: string; images: string[]; }
export interface LandingData {
  hero: typeof DEFAULT_HERO;
  heroImages: string[];
  values: typeof DEFAULT_VALUES;
  valuesStyle: typeof DEFAULT_VALUES_STYLE;
  visual: typeof DEFAULT_VISUAL;
  /** Gambar kartu alasan bergabung, urut kartu 1, 2, … (kosong = ikon). */
  valueImages: string[];
  lifeHeading: typeof DEFAULT_LIFE_HEADING;
  programs: LandingProgram[];
  faqs: typeof DEFAULT_FAQ;
  cta: typeof DEFAULT_CTA;
  faqHeading: typeof DEFAULT_FAQ_HEADING;
}

export interface Branding {
  header: typeof DEFAULT_HEADER;
  footer: typeof DEFAULT_FOOTER;
  login: typeof DEFAULT_LOGIN;
  partnerLogo: string;
  brandLogo: string;
  loginImage: string;
  visual: typeof DEFAULT_VISUAL;
}
export const DEFAULT_BRANDING: Branding = {
  header: DEFAULT_HEADER, footer: DEFAULT_FOOTER, login: DEFAULT_LOGIN, visual: DEFAULT_VISUAL,
  partnerLogo: DEFAULT_PARTNER_LOGO, brandLogo: DEFAULT_BRAND_LOGO, loginImage: DEFAULT_LOGIN_IMAGE,
};

/** Konten landing page dari back office. Bagian yang belum diatur memakai isi bawaan. */
/**
 * Versi English dari Konten: tiap kolom "x" boleh punya pasangan "xEn". Dipakai penerjemah situs saat mode English,
 * jadi teks yang diubah admin tetap tampil dalam bahasa Inggris (bukan bahasa Indonesia) di mode EN.
 */
function englishEntries(contents: Record<string, any>): Record<string, string> {
  const out: Record<string, string> = {};
  const visit = (node: any) => {
    if (Array.isArray(node)) { node.forEach(visit); return; }
    if (!node || typeof node !== 'object') return;
    for (const [key, value] of Object.entries(node)) {
      if (key.endsWith('En') && typeof value === 'string' && value.trim()) {
        const source = node[key.slice(0, -2)];
        if (typeof source === 'string' && source.trim()) out[source] = value;
      } else if (value && typeof value === 'object') {
        visit(value);
      }
    }
  };
  visit(contents);
  return out;
}

/**
 * Teks halaman login/daftar = kalimat ajakan hero, kecuali admin sudah mengisi teks login sendiri.
 * Teks login bawaan lama ("Bergabung dengan Talent Pool Sarinah") dianggap belum diisi.
 */
function loginText(contents: Record<string, any>): typeof DEFAULT_LOGIN {
  const hero = { ...DEFAULT_HERO, ...(contents['HERO'] && typeof contents['HERO'] === 'object' ? contents['HERO'] : {}) };
  const saved = contents['LOGIN'];
  const oldDefault = /^(bergabung dengan talent pool sarinah|join the sarinah talent pool)$/i.test(String(saved?.title || '').trim());
  if (saved && typeof saved === 'object' && saved.title && !oldDefault) return { ...DEFAULT_LOGIN, ...saved };
  return { ...DEFAULT_LOGIN, title: hero.title, subtitle: hero.subtitle, titleEn: hero.titleEn, subtitleEn: hero.subtitleEn } as typeof DEFAULT_LOGIN;
}

/** Tombol utama hero dulu "Jelajahi Talent Pool"; sekarang "Jelajahi Peluang" (membuka daftar lowongan). */
function normalizeHero(hero: typeof DEFAULT_HERO): typeof DEFAULT_HERO {
  return (hero.primaryCta || '').trim() === 'Jelajahi Talent Pool' ? { ...hero, primaryCta: 'Jelajahi Peluang' } : hero;
}

/** Judul Life at Sarinah lama ("Sarinah in Motion" dengan label kecil "Life at Sarinah") disederhanakan jadi judul "Life at Sarinah". */
function normalizeLifeHeading(heading: typeof DEFAULT_LIFE_HEADING): typeof DEFAULT_LIFE_HEADING {
  if ((heading.title || '').trim().toLowerCase() !== 'sarinah in motion') return heading;
  return { ...heading, title: 'Life at Sarinah', eyebrow: (heading.eyebrow || '').trim().toLowerCase() === 'life at sarinah' ? '' : heading.eyebrow };
}

/** Teks footer lama yang tersimpan di Konten disesuaikan ke nama resmi: "PT Sarinah (Persero)" dan "Portal Karier". */
function normalizeFooter(footer: typeof DEFAULT_FOOTER): typeof DEFAULT_FOOTER {
  const persero = (v: string) => (v || '').trim() === 'PT Sarinah' ? 'PT Sarinah (Persero)' : v;
  const tagline = /^(portal karier|careers? portal)\s*&\s*talent pool$/i.test((footer.tagline || '').trim()) ? 'Portal Karier' : footer.tagline;
  const email = (footer.email || '').trim().toLowerCase() === 'div.sekretariat@sarinah.co.id' ? 'career@sarinah.co.id' : footer.email;
  return { ...footer, company: persero(footer.company), copyright: persero(footer.copyright), tagline, email };
}

@Injectable({ providedIn: 'root' })
export class SiteContentService {
  constructor(private http: HttpClient) {}

  private site$?: Observable<{ contents?: Record<string, any>; banners?: any[]; language?: string }>;

  /** Respons /public/site (dipakai bersama oleh landing dan pengaturan bahasa). */
  raw() {
    return this.site$ ||= this.http.get<{ contents?: Record<string, any>; banners?: any[]; language?: string }>(`${API_BASE}/public/site`).pipe(
      tap((site) => addTranslations(englishEntries(site?.contents || {}))),
      shareReplay(1),
    );
  }

  /** Header, footer, logo, dan teks halaman login. Yang belum diatur memakai isi bawaan. */
  branding(): Observable<Branding> {
    return this.raw().pipe(
      map((site) => {
        const contents = site?.contents || {};
        const banners = site?.banners || [];
        const object = (key: string, fallback: any) => (contents[key] && typeof contents[key] === 'object' && !Array.isArray(contents[key]) ? { ...fallback, ...contents[key] } : fallback);
        const image = (category: string, fallback: string) => {
          const found = banners.find((b) => b.category === category);
          return found ? APP_BASE + found.imageUrl : fallback;
        };
        return {
          header: object('HEADER', DEFAULT_HEADER), footer: normalizeFooter(object('FOOTER', DEFAULT_FOOTER)), login: loginText(contents), visual: object('VISUAL', DEFAULT_VISUAL),
          partnerLogo: image('LOGO_PARTNER', DEFAULT_PARTNER_LOGO), brandLogo: image('LOGO_BRAND', DEFAULT_BRAND_LOGO), loginImage: image('LOGIN_IMAGE', DEFAULT_LOGIN_IMAGE),
        } as Branding;
      }),
      catchError(() => of(DEFAULT_BRANDING)),
    );
  }

  landing(): Observable<LandingData> {
    return this.raw().pipe(
      map((site) => this.merge(site?.contents || {}, site?.banners || [])),
      catchError(() => of(this.merge({}, []))),
    );
  }

  private merge(contents: Record<string, any>, banners: any[]): LandingData {
    const url = (b: any) => APP_BASE + b.imageUrl;
    const list = (key: string, fallback: any[]) => (Array.isArray(contents[key]) && contents[key].length ? contents[key] : fallback);
    const object = (key: string, fallback: any) => (contents[key] && typeof contents[key] === 'object' && !Array.isArray(contents[key]) ? { ...fallback, ...contents[key] } : fallback);
    const heroImages = banners.filter((b) => b.category === 'HERO').map(url);
    const programs = list('LIFE_PROGRAMS', DEFAULT_LIFE_PROGRAMS).map((p: any): LandingProgram => {
      const custom = banners.filter((b) => b.category === 'LIFE' && b.groupKey === p.key).map(url);
      return { key: p.key, title: p.title, description: p.description, images: custom.length ? custom : (DEFAULT_LIFE_IMAGES[p.key] || []) };
    });
    return {
      hero: normalizeHero(object('HERO', DEFAULT_CONTENT['HERO'])),
      heroImages: heroImages.length ? heroImages : [DEFAULT_HERO_IMAGE],
      values: list('VALUES', DEFAULT_VALUES),
      valuesStyle: object('VALUES_STYLE', DEFAULT_VALUES_STYLE),
      visual: object('VISUAL', DEFAULT_VISUAL),
      valueImages: list('VALUES', DEFAULT_VALUES).map((_: unknown, i: number) => {
        const image = banners.find((b) => b.category === 'VALUE' && b.groupKey === 'value-' + (i + 1));
        return image ? url(image) : '';
      }),
      lifeHeading: normalizeLifeHeading(object('LIFE_HEADING', DEFAULT_LIFE_HEADING)),
      programs,
      faqs: list('FAQ', DEFAULT_FAQ),
      cta: object('CTA', DEFAULT_CTA),
      faqHeading: object('FAQ_HEADING', DEFAULT_FAQ_HEADING),
    };
  }
}
