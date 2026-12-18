import { CommonModule, DatePipe } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BackofficeLayoutComponent } from '../../shared/backoffice-layout.component';
import { BackofficeOverlayDirective } from '../../shared/backoffice-overlay.directive';
import { IconComponent } from '../../shared/icon.component';
import { BackofficeApiService } from '../../core/service/api/backoffice-api.service';
import { DEFAULT_CONTENT } from '../public/site-defaults';
import { EN } from '../../core/i18n/en';
import { apiErrorMessage } from '../../core/util/api-error';

interface Field {
  name: string; label: string; type: 'text' | 'textarea' | 'icon' | 'choice'; max: number;
  /** Tanpa versi English (mis. nomor telepon, email). */ noEn?: boolean;
  /** Boleh dikosongkan (bagian itu tidak ditampilkan). */ optional?: boolean;
  /** Pilihan untuk type 'choice'. */ choices?: { value: string; label: string }[];
}
interface Schema { kind: 'object' | 'list'; fields: Field[]; itemLabel?: string; min?: number; max?: number; hint?: string; }

const ICON_CHOICES = [
  { value: 'users', label: 'Tim' }, { value: 'sprout', label: 'Tumbuh' }, { value: 'building', label: 'Gedung' },
  { value: 'shield', label: 'Perisai' }, { value: 'heart', label: 'Hati' }, { value: 'award', label: 'Penghargaan' },
  { value: 'globe', label: 'Dunia' }, { value: 'grad', label: 'Pendidikan' },
  { value: 'sparkles', label: 'Inspirasi' }, { value: 'lightbulb', label: 'Ide' }, { value: 'target', label: 'Dampak' },
  { value: 'rocket', label: 'Kemajuan' }, { value: 'trending', label: 'Pertumbuhan' }, { value: 'handshake', label: 'Kolaborasi' },
];

const SCHEMAS: Record<string, Schema> = {
  HERO: { kind: 'object', fields: [
    { name: 'title', label: 'Judul utama', type: 'text', max: 150 },
    { name: 'subtitle', label: 'Kalimat pendukung', type: 'textarea', max: 300 },
    { name: 'primaryCta', label: 'Teks tombol utama', type: 'text', max: 40 },
    { name: 'secondaryCta', label: 'Teks tombol kedua', type: 'text', max: 40 },
  ], hint: 'Foto hero diatur di menu Banner.' },
  VALUES: { kind: 'list', itemLabel: 'Poin', min: 1, max: 6, fields: [
    { name: 'icon', label: 'Ikon', type: 'icon', max: 20 },
    { name: 'title', label: 'Judul', type: 'text', max: 80 },
    { name: 'text', label: 'Keterangan', type: 'textarea', max: 250 },
  ] },
  LIFE_HEADING: { kind: 'object', fields: [
    { name: 'eyebrow', label: 'Label kecil (opsional)', type: 'text', max: 60, optional: true },
    { name: 'title', label: 'Judul', type: 'text', max: 100 },
    { name: 'tagline', label: 'Tagline (opsional)', type: 'text', max: 200, optional: true },
    { name: 'lead', label: 'Deskripsi', type: 'textarea', max: 300 },
  ], hint: 'Judul dan deskripsi di atas carousel Life at Sarinah. Kolom opsional yang dikosongkan tidak ditampilkan.' },
  VISUAL: { kind: 'object', fields: [
    { name: 'mode', label: 'Visual hero & halaman login', type: 'choice', max: 20, noEn: true, choices: [
      { value: 'supergraphic', label: 'Supergrafik Sarinah (motif berwarna brand)' },
      { value: 'photo', label: 'Foto (diunggah di menu Banner: Hero dan Gambar halaman login)' },
    ] },
  ], hint: 'Mengatur gambar di sisi kanan hero landing page dan sisi kiri halaman login/daftar. Latar "Siap memulai karier" ikut pilihan ini (supergrafik, atau foto hero pertama).' },
  VALUES_STYLE: { kind: 'object', fields: [
    { name: 'display', label: 'Tampilan kartu', type: 'choice', max: 10, noEn: true, choices: [
      { value: 'icon', label: 'Dengan ikon' },
      { value: 'none', label: 'Tanpa ikon (hanya teks)' },
      { value: 'image', label: 'Dengan gambar (unggah di menu Banner › Kartu alasan bergabung)' },
    ] },
  ], hint: 'Pilih tampilan kartu "Alasan bergabung" di bawah hero. Mode gambar memakai gambar kecil yang diunggah per kartu; kartu tanpa gambar tetap memakai ikon.' },
  LIFE_PROGRAMS: { kind: 'list', itemLabel: 'Program', min: 1, max: 8, fields: [
    { name: 'title', label: 'Nama program', type: 'text', max: 80 },
    { name: 'description', label: 'Deskripsi', type: 'textarea', max: 600 },
  ], hint: 'Foto tiap program diatur di menu Banner. Menghapus program menyembunyikan foto-fotonya dari landing page.' },
  OPTION_FUNCTIONS: { kind: 'list', itemLabel: 'Fungsi', min: 1, max: 100, fields: [
    { name: 'name', label: 'Nama fungsi', type: 'text', max: 100 },
  ], hint: 'Pilihan Fungsi yang diminati di formulir kandidat. Jawaban kandidat yang sudah tersimpan tidak berubah bila pilihan dihapus.' },
  OPTION_LOCATIONS: { kind: 'list', itemLabel: 'Lokasi', min: 1, max: 100, fields: [
    { name: 'name', label: 'Nama lokasi', type: 'text', max: 100 },
  ], hint: 'Pilihan Lokasi kerja yang diminati di formulir kandidat. Lokasi baru langsung bisa dipilih kandidat; kandidat lama menambahkannya lewat menu Profil. Jawaban yang sudah tersimpan tidak berubah bila pilihan dihapus.' },
  HEADER: { kind: 'object', fields: [
    { name: 'navHome', label: 'Menu: Home', type: 'text', max: 30 },
    { name: 'navLife', label: 'Menu: Life at Sarinah', type: 'text', max: 30 },
    { name: 'navOpen', label: 'Menu: Open Positions', type: 'text', max: 30 },
    { name: 'navFaq', label: 'Menu: FAQ', type: 'text', max: 30 },
    { name: 'signIn', label: 'Tombol masuk', type: 'text', max: 30 },
  ], hint: 'Logo header diatur di menu Banner (kategori Logo).' },
  FOOTER: { kind: 'object', fields: [
    { name: 'aboutTitle', label: 'Judul tentang Sarinah (opsional)', type: 'text', max: 60, optional: true },
    { name: 'description', label: 'Tentang Sarinah', type: 'textarea', max: 400 },
    { name: 'exploreTitle', label: 'Judul kolom tautan', type: 'text', max: 40 },
    { name: 'contactTitle', label: 'Judul kolom kontak', type: 'text', max: 40 },
    { name: 'company', label: 'Nama perusahaan', type: 'text', max: 100, noEn: true },
    { name: 'address', label: 'Alamat', type: 'text', max: 200, noEn: true },
    { name: 'phone', label: 'Telepon', type: 'text', max: 40, noEn: true },
    { name: 'email', label: 'Email', type: 'text', max: 120, noEn: true },
    { name: 'copyright', label: 'Nama di hak cipta', type: 'text', max: 100, noEn: true },
    { name: 'tagline', label: 'Teks bawah kanan', type: 'text', max: 100 },
  ], hint: 'Logo footer memakai Logo Sarinah dari menu Banner.' },
  LOGIN: { kind: 'object', fields: [
    { name: 'title', label: 'Judul', type: 'text', max: 120 },
    { name: 'subtitle', label: 'Kalimat pendukung', type: 'textarea', max: 250 },
  ], hint: 'Teks di sisi kiri halaman login/daftar. Bawaannya sama dengan kalimat ajakan di hero; "Kembalikan ke bawaan" mengikuti hero lagi. Gambar latar diatur di menu Banner (Gambar halaman login).' },
  CTA: { kind: 'object', fields: [
    { name: 'title', label: 'Judul', type: 'text', max: 120 },
    { name: 'text', label: 'Kalimat pendukung', type: 'textarea', max: 250 },
    { name: 'button', label: 'Teks tombol', type: 'text', max: 40 },
  ], hint: 'Ajakan di bawah Life at Sarinah (latar foto hero). Tombol membuka halaman Open Positions.' },
  FAQ_HEADING: { kind: 'object', fields: [
    { name: 'eyebrow', label: 'Label kecil', type: 'text', max: 40 },
    { name: 'title', label: 'Judul', type: 'text', max: 120 },
    { name: 'text', label: 'Kalimat pendukung', type: 'textarea', max: 300 },
  ], hint: 'Teks di sisi kiri daftar FAQ. Pertanyaan dan jawabannya diatur di konten "Pertanyaan yang sering diajukan".' },
  FAQ: { kind: 'list', itemLabel: 'Pertanyaan', min: 1, max: 20, fields: [
    { name: 'q', label: 'Pertanyaan', type: 'text', max: 200 },
    { name: 'a', label: 'Jawaban', type: 'textarea', max: 800 },
  ] },
};

@Component({
    selector: 'app-backoffice-site-content',
    imports: [CommonModule, FormsModule, DatePipe, BackofficeLayoutComponent, BackofficeOverlayDirective, IconComponent],
    template: `
    <app-backoffice-layout active="site">
      <div class="bo-head">
        <div>
          <h1>Konten</h1>
          <p>Atur teks landing page, header, footer, dan halaman login/daftar dalam Bahasa Indonesia dan English. Bagian yang belum diubah memakai teks bawaan.</p>
        </div>
        <div class="bo-actions">
          <button class="btn btn-secondary" type="button" (click)="load()"><app-icon name="history" [size]="16"></app-icon> Muat ulang</button>
        </div>
      </div>
    
      <section class="table-card language-card">
        <div class="language-setting">
          <div>
            <h2>Bahasa tampilan situs</h2>
            <p class="muted">Bahasa bawaan untuk seluruh situs kandidat: landing page, lowongan, daftar/login, formulir data, dan portal. Pengunjung tetap dapat menggantinya lewat tombol ID/EN di header; pilihannya disimpan di browser masing-masing. Back office tetap Bahasa Indonesia.</p>
          </div>
          <div class="language-controls">
            <select [(ngModel)]="language" name="siteLanguage" aria-label="Bahasa tampilan situs">
              <option value="id">Bahasa Indonesia</option>
              <option value="en">English</option>
            </select>
            <button type="button" class="btn btn-primary" (click)="saveLanguage()" [disabled]="languageSaving || language === savedLanguage">{{ languageSaving ? 'Menyimpan…' : 'Simpan' }}</button>
          </div>
        </div>
        @if (languageSaved) {
          <div class="alert alert-success" role="status" style="margin: 0 18px 14px"><app-icon name="check"></app-icon><span>Bahasa tersimpan. Pengunjung melihat bahasa baru setelah memuat ulang halaman.</span></div>
        }
        @if (languageError) {
          <div class="alert alert-error" role="alert" style="margin: 0 18px 14px"><app-icon name="alert"></app-icon><span>{{ languageError }}</span></div>
        }
        @if (language === 'en') {
          <p class="muted" style="margin: 0 18px 14px; font-size: 13.5px">Mode English memakai kolom <strong>EN</strong> di tiap konten. Bila kolom EN kosong, teks bawaan diterjemahkan otomatis; teks yang Anda ubah sendiri tanpa versi EN tampil dalam Bahasa Indonesia.</p>
        }
      </section>
    
      <section class="table-card responsive">
        @if (error) {
          <div class="alert alert-error" role="alert" style="margin: 12px 18px"><app-icon name="alert"></app-icon><span>{{ error }}</span></div>
        }
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>#</th><th>Nama</th><th>Kunci</th><th>Kategori</th><th>Terakhir diubah</th><th>Aksi</th></tr></thead>
            <tbody>
              @for (c of rows; track c; let i = $index) {
                <tr>
                  <td>{{ i + 1 }}</td>
                  <td><strong>{{ c.name }}</strong></td>
                  <td>{{ c.key }}</td>
                  <td><span class="tag tag-info">{{ c.category }}</span></td>
                  <td>{{ c.updatedAt ? (c.updatedAt | date: 'dd MMM yyyy HH:mm') : 'Bawaan (belum diubah)' }}</td>
                  <td class="actions"><div class="row-actions"><button class="icon-btn" (click)="open(c)" [attr.aria-label]="'Ubah ' + c.name" title="Ubah"><app-icon name="edit" [size]="16"></app-icon></button></div></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <div class="cards">
          @for (c of rows; track c) {
            <article>
              <div class="card-head"><div><strong>{{ c.name }}</strong><small>{{ c.category }} · {{ c.updatedAt ? (c.updatedAt | date: 'dd MMM yyyy HH:mm') : 'Bawaan' }}</small></div></div>
              <div class="card-actions"><button class="btn btn-secondary btn-sm" (click)="open(c)">Ubah</button></div>
            </article>
          }
        </div>
      </section>
    
      @if (current) {
        <div class="drawer-backdrop" (click)="closeOnBackdrop($event)">
          <aside class="drawer wide" [boOverlay]="true" (overlayClose)="current = null" role="dialog" aria-modal="true" aria-labelledby="content-title">
            <header class="drawer-head">
              <div><h2 id="content-title">{{ current.name }}</h2><p>{{ schema.hint || 'Perubahan tampil di landing page setelah disimpan.' }}</p></div>
              <button type="button" class="icon-btn" (click)="current = null" aria-label="Tutup"><app-icon name="x"></app-icon></button>
            </header>
            <div class="drawer-body">
              @if (loadingDetail) {
                <p class="muted">Memuat…</p>
              }
              @if (!loadingDetail) {
                <div class="content-editor">
                  @if (schema.kind === 'object') {
                    <ng-container *ngTemplateOutlet="fields; context: { $implicit: objectValue, prefix: 'o' }"></ng-container>
                  }
                  @if (schema.kind === 'list') {
                    @for (item of listValue; track item; let i = $index) {
                      <article class="content-item">
                        <div class="content-item-head">
                          <strong>{{ schema.itemLabel }} {{ i + 1 }}</strong>
                          <div class="content-item-actions">
                            <button type="button" class="icon-btn" (click)="move(i, -1)" [disabled]="i === 0" aria-label="Naikkan"><app-icon name="chevron-up" [size]="16"></app-icon></button>
                            <button type="button" class="icon-btn" (click)="move(i, 1)" [disabled]="i === listValue.length - 1" aria-label="Turunkan"><app-icon name="chevron-down" [size]="16"></app-icon></button>
                            <button type="button" class="icon-btn" (click)="removeItem(i)" [disabled]="listValue.length <= (schema.min || 1)" aria-label="Hapus"><app-icon name="trash" [size]="16"></app-icon></button>
                          </div>
                        </div>
                        <ng-container *ngTemplateOutlet="fields; context: { $implicit: item, prefix: 'i' + i }"></ng-container>
                      </article>
                    }
                    @if (listValue.length < (schema.max || 20)) {
                      <button type="button" class="btn btn-secondary" (click)="addItem()"><app-icon name="plus" [size]="16"></app-icon> Tambah {{ schema.itemLabel?.toLowerCase() }}</button>
                    }
                  }
                  @if (saveError) {
                    <div class="alert alert-error" role="alert"><app-icon name="alert"></app-icon><span>{{ saveError }}</span></div>
                  }
                  @if (saved) {
                    <div class="alert alert-success" role="status"><app-icon name="check"></app-icon><span>Tersimpan. Landing page sudah memakai teks ini.</span></div>
                  }
                </div>
              }
            </div>
            <footer class="drawer-foot">
              <button class="btn btn-ghost" type="button" (click)="resetDefault()" [disabled]="loadingDetail">Kembalikan ke bawaan</button>
              <button class="btn btn-secondary" type="button" (click)="current = null">Tutup</button>
              <button class="btn btn-primary" type="button" (click)="save()" [disabled]="saving || loadingDetail">{{ saving ? 'Menyimpan…' : 'Simpan' }}</button>
            </footer>
          </aside>
        </div>
      }
    
      <ng-template #fields let-item let-prefix="prefix">
        <div class="form-grid">
          @for (f of schema.fields; track f) {
            @if (f.type === 'choice') {
              <fieldset class="field span-2 choice-group">
                <legend>{{ f.label }}</legend>
                @for (c of f.choices || []; track c.value) {
                  <label class="check"><input type="radio" [name]="prefix + f.name" [value]="c.value" [(ngModel)]="item[f.name]"> {{ c.label }}</label>
                }
              </fieldset>
            } @else if (f.type === 'icon') {
              <fieldset class="field span-2 icon-picker">
                <legend>{{ f.label }}</legend>
                <div class="icon-grid">
                  @for (ic of icons; track ic.value) {
                    <label class="icon-opt" [class.on]="item[f.name] === ic.value" [title]="ic.label">
                      <input type="radio" [name]="prefix + f.name" [value]="ic.value" [(ngModel)]="item[f.name]">
                      <app-icon [name]="ic.value" [size]="22" [stroke]="1.7"></app-icon>
                      <span>{{ ic.label }}</span>
                    </label>
                  }
                </div>
              </fieldset>
            } @else {
              <div class="field span-2 bilingual">
                <span class="bi-label">{{ f.label }}</span>
                <div class="bi-grid" [class.single]="f.noEn">
                  <label><small class="lang-tag">ID</small>
                    @if (f.type === 'textarea') {
                      <textarea rows="3" [maxlength]="f.max" [(ngModel)]="item[f.name]" [name]="prefix + f.name" [attr.aria-label]="f.label + ' (Indonesia)'"></textarea>
                    } @else {
                      <input [maxlength]="f.max" [(ngModel)]="item[f.name]" [name]="prefix + f.name" [attr.aria-label]="f.label + ' (Indonesia)'">
                    }
                    <small class="char-count" [class.full]="(item[f.name] || '').length >= f.max">{{ (item[f.name] || '').length }}/{{ f.max }}@if ((item[f.name] || '').length >= f.max) { · batas maksimal }</small>
                  </label>
                  @if (!f.noEn) {
                    <label><small class="lang-tag en">EN</small>
                      @if (f.type === 'textarea') {
                        <textarea rows="3" [maxlength]="f.max" [(ngModel)]="item[f.name + 'En']" [name]="prefix + f.name + 'En'" [placeholder]="enPlaceholder(item[f.name])" [attr.aria-label]="f.label + ' (English)'"></textarea>
                      } @else {
                        <input [maxlength]="f.max" [(ngModel)]="item[f.name + 'En']" [name]="prefix + f.name + 'En'" [placeholder]="enPlaceholder(item[f.name])" [attr.aria-label]="f.label + ' (English)'">
                      }
                      <small class="char-count" [class.full]="(item[f.name + 'En'] || '').length >= f.max">{{ (item[f.name + 'En'] || '').length }}/{{ f.max }}@if ((item[f.name + 'En'] || '').length >= f.max) { · batas maksimal }</small>
                    </label>
                  }
                </div>
              </div>
            }
          }
        </div>
      </ng-template>
    </app-backoffice-layout>
    `
})
export class BackofficeSiteContentComponent implements OnInit {
  rows: any[] = [];
  error = '';
  current: any = null;
  loadingDetail = false;
  saving = false;
  saved = false;
  saveError = '';
  objectValue: any = {};
  listValue: any[] = [];
  readonly icons = ICON_CHOICES;

  constructor(private api: BackofficeApiService) {}

  /** Petunjuk kolom English: terjemahan bawaan bila ada, atau keterangan opsional. */
  enPlaceholder(source: string | null | undefined): string {
    const builtIn = source ? (EN as Record<string, string>)[String(source).replace(/\s+/g, ' ').trim()] : '';
    return builtIn ? 'Bawaan: ' + builtIn : 'Opsional. Kosong = situs English menampilkan teks Indonesia';
  }

  get schema(): Schema {
    return SCHEMAS[this.current?.key] || { kind: 'object', fields: [] };
  }

  ngOnInit(): void {
    this.load();
    this.api.siteLanguage().subscribe({ next: (r) => this.language = this.savedLanguage = r?.language || 'id' });
  }

  language = 'id';
  savedLanguage = 'id';
  languageSaving = false;
  languageSaved = false;
  languageError = '';

  saveLanguage(): void {
    this.languageSaving = true;
    this.languageSaved = false;
    this.languageError = '';
    this.api.saveSiteLanguage(this.language).subscribe({
      next: (r) => { this.languageSaving = false; this.language = this.savedLanguage = r.language; this.languageSaved = true; },
      error: (err) => { this.languageSaving = false; this.languageError = apiErrorMessage(err, 'Bahasa belum tersimpan. Coba lagi.'); },
    });
  }

  load(): void {
    this.error = '';
    this.api.siteContents().subscribe({
      next: (rows) => this.rows = rows || [],
      error: () => this.error = 'Daftar konten belum bisa dimuat. Coba lagi.',
    });
  }

  open(row: any): void {
    this.current = row;
    this.saved = false;
    this.saveError = '';
    this.loadingDetail = true;
    this.api.siteContent(row.key).subscribe({
      next: (detail) => { this.setValue(detail?.value ?? DEFAULT_CONTENT[row.key]); this.loadingDetail = false; },
      error: () => { this.setValue(DEFAULT_CONTENT[row.key]); this.loadingDetail = false; this.saveError = 'Isi tersimpan belum bisa dimuat; ditampilkan isi bawaan.'; },
    });
  }

  private setValue(value: any): void {
    const copy = JSON.parse(JSON.stringify(value ?? (this.schema.kind === 'list' ? [] : {})));
    if (this.schema.kind === 'list') this.listValue = Array.isArray(copy) ? copy : [];
    else this.objectValue = copy;
  }

  resetDefault(): void {
    if (this.current.key === 'LOGIN') {
      // Bawaan login = kalimat ajakan hero yang sedang dipakai.
      this.api.siteContent('HERO').subscribe({
        next: (hero) => this.setValue({ title: hero?.value?.title || DEFAULT_CONTENT['LOGIN'].title, subtitle: hero?.value?.subtitle || DEFAULT_CONTENT['LOGIN'].subtitle,
          titleEn: hero?.value?.titleEn, subtitleEn: hero?.value?.subtitleEn }),
        error: () => this.setValue(DEFAULT_CONTENT['LOGIN']),
      });
      this.saved = false;
      return;
    }
    this.setValue(DEFAULT_CONTENT[this.current.key]);
    this.saved = false;
  }

  closeOnBackdrop(event: MouseEvent): void {
    if ((event.target as HTMLElement).classList.contains('drawer-backdrop')) this.current = null;
  }

  move(i: number, delta: number): void {
    const j = i + delta;
    if (j < 0 || j >= this.listValue.length) return;
    [this.listValue[i], this.listValue[j]] = [this.listValue[j], this.listValue[i]];
  }

  removeItem(i: number): void {
    this.listValue.splice(i, 1);
  }

  addItem(): void {
    const item: any = {};
    this.schema.fields.forEach((f) => item[f.name] = f.type === 'icon' ? ICON_CHOICES[0].value : '');
    if (this.current.key === 'LIFE_PROGRAMS') item.key = 'program-' + Math.random().toString(36).slice(2, 8);
    this.listValue.push(item);
  }

  save(): void {
    this.saveError = '';
    this.saved = false;
    const value = this.schema.kind === 'list' ? this.listValue : this.objectValue;
    const items = this.schema.kind === 'list' ? this.listValue : [this.objectValue];
    const textFields = this.schema.fields.filter((f) => f.type !== 'icon' && !f.optional);
    if (items.some((item) => textFields.some((f) => !String(item[f.name] ?? '').trim()))) {
      this.saveError = 'Semua kolom wajib diisi.';
      return;
    }
    this.saving = true;
    this.api.saveSiteContent(this.current.key, value).subscribe({
      next: (detail) => {
        this.saving = false;
        this.saved = true;
        const row = this.rows.find((r) => r.key === this.current.key);
        if (row) row.updatedAt = detail?.updatedAt;
      },
      error: (err) => { this.saving = false; this.saveError = apiErrorMessage(err, 'Konten belum tersimpan. Coba lagi.'); },
    });
  }
}
