import { DEFAULT_FUNCTIONS, DEFAULT_LOCATIONS } from '../../shared/talent-options';
import { LIFE_HEADING, LIFE_PROGRAMS, LifeProgram } from './life-at-sarinah.config';

/** Isi bawaan landing page. Dipakai bila belum ada isi yang disimpan dari back office. */
export const DEFAULT_HERO = {
  title: 'Jadilah Bagian dari Warisan Ritel Kreatif Indonesia',
  subtitle: 'Temukan peluang untuk berkembang, berkarya, dan membanggakan produk lokal Indonesia.',
  primaryCta: 'Jelajahi Peluang',
  secondaryCta: 'Gabung Talent Pool',
};
export const DEFAULT_HERO_IMAGE = 'assets/images/hero-sarinah.jpg';

export const DEFAULT_VALUES = [
  { icon: 'users', title: 'Bergabung dalam Talent Pool', text: 'Kesempatan untuk menjadi bagian dari jaringan talenta Sarinah.' },
  { icon: 'sprout', title: 'Peluang berkembang', text: 'Dapatkan kesempatan karier yang sesuai dengan kompetensi dan minat Anda.' },
  { icon: 'building', title: 'Berkontribusi untuk Indonesia', text: 'Bersama Sarinah, hadirkan nilai dan inspirasi bagi masyarakat Indonesia.' },
  { icon: 'shield', title: 'Keamanan data', text: 'Data Anda dikelola sesuai UU Perlindungan Data Pribadi dan hanya digunakan untuk rekrutmen.' },
];

export const DEFAULT_LIFE_HEADING = { ...LIFE_HEADING };
/** Visual hero & halaman login: supergrafik Sarinah (bawaan) atau foto dari menu Banner. */
export const DEFAULT_VISUAL = { mode: 'supergraphic' as 'supergraphic' | 'photo' };
/** Tampilan kartu "Alasan bergabung": ikon, tanpa ikon, atau gambar (diunggah di Banner kategori Kartu alasan bergabung). */
export const DEFAULT_VALUES_STYLE = { display: 'icon' as 'icon' | 'none' | 'image' };
export const DEFAULT_LIFE_PROGRAMS: Array<Pick<LifeProgram, 'key' | 'title' | 'description'>> =
  LIFE_PROGRAMS.map(({ key, title, description }) => ({ key, title, description }));
export const DEFAULT_LIFE_IMAGES: Record<string, string[]> =
  Object.fromEntries(LIFE_PROGRAMS.map((p) => [p.key, p.images]));

export const DEFAULT_FAQ = [
  { q: 'Apa itu Talent Pool?', a: 'Talent Pool adalah basis data profil kandidat Sarinah. Profil Anda akan dipertimbangkan saat ada kebutuhan posisi yang relevan, meskipun Anda belum melamar lowongan tertentu.' },
  { q: 'Apakah saya harus melamar posisi tertentu?', a: 'Tidak. Anda dapat bergabung ke Talent Pool terlebih dahulu, lalu melamar lowongan yang sedang dibuka kapan saja dari akun yang sama.' },
  { q: 'Bagaimana proses setelah saya mendaftar?', a: 'Tim Human Capital meninjau profil dan CV Anda. Jika ada posisi yang sesuai, kami menghubungi Anda melalui email atau WhatsApp untuk tahap berikutnya.' },
  { q: 'Bagaimana saya memantau status lamaran?', a: 'Masuk ke akun Anda, lalu buka Profil saya. Status setiap lamaran tampil di bagian Lamaran saya, lengkap dengan riwayat prosesnya.' },
];

export const DEFAULT_HEADER = {
  navHome: 'Home', navLife: 'Life at Sarinah', navOpen: 'Open Positions', navFaq: 'FAQ', signIn: 'Masuk',
};
export const DEFAULT_FOOTER = {
  aboutTitle: 'Tentang Sarinah',
  description: 'Sarinah adalah department store pertama di Indonesia yang kini menjadi etalase produk lokal unggulan, tempat bertemunya karya, budaya, dan talenta Indonesia.',
  exploreTitle: 'Jelajahi', contactTitle: 'Kontak',
  company: 'PT Sarinah (Persero)', address: 'Jl. M.H. Thamrin No. 11, Jakarta Pusat', phone: '(021) 3192 3008', email: 'career@sarinah.co.id',
  copyright: 'PT Sarinah (Persero)', tagline: 'Portal Karier',
};
/** Halaman login/daftar memakai kalimat ajakan yang sama dengan hero, kecuali diatur sendiri di Konten. */
export const DEFAULT_LOGIN = {
  title: DEFAULT_HERO.title,
  subtitle: DEFAULT_HERO.subtitle,
};
export const DEFAULT_CTA = {
  title: 'Siap memulai karier Anda?',
  text: 'Temukan peluang karier terbaru dan jadilah bagian dari perjalanan Sarinah.',
  button: 'Lihat lowongan',
};
export const DEFAULT_FAQ_HEADING = {
  eyebrow: 'FAQ',
  title: 'Pertanyaan yang sering diajukan',
  text: 'Belum menemukan jawaban yang Anda cari? Tim Human Capital siap membantu lewat kontak di bagian bawah halaman ini.',
};
export const DEFAULT_PARTNER_LOGO = 'images/Danantara_Indonesia.png';
export const DEFAULT_BRAND_LOGO = 'images/sarinah.png';
export const DEFAULT_LOGIN_IMAGE = 'assets/images/hero-sarinah.jpg';

export const DEFAULT_CONTENT: Record<string, any> = {
  HERO: DEFAULT_HERO,
  VALUES: DEFAULT_VALUES,
  LIFE_HEADING: DEFAULT_LIFE_HEADING,
  LIFE_PROGRAMS: DEFAULT_LIFE_PROGRAMS,
  CTA: DEFAULT_CTA,
  VALUES_STYLE: DEFAULT_VALUES_STYLE,
  VISUAL: DEFAULT_VISUAL,
  FAQ_HEADING: DEFAULT_FAQ_HEADING,
  FAQ: DEFAULT_FAQ,
  OPTION_FUNCTIONS: DEFAULT_FUNCTIONS.map((name) => ({ name })),
  OPTION_LOCATIONS: DEFAULT_LOCATIONS.map((name) => ({ name })),
  HEADER: DEFAULT_HEADER,
  FOOTER: DEFAULT_FOOTER,
  LOGIN: DEFAULT_LOGIN,
};
