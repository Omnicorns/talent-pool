import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BackofficeLayoutComponent } from '../../shared/backoffice-layout.component';
import { BackofficeOverlayDirective } from '../../shared/backoffice-overlay.directive';
import { IconComponent } from '../../shared/icon.component';
import { BackofficeApiService } from '../../core/service/api/backoffice-api.service';
import { DEFAULT_LIFE_PROGRAMS, DEFAULT_VALUES } from '../public/site-defaults';
import { apiErrorMessage } from '../../core/util/api-error';

@Component({
    selector: 'app-backoffice-banners',
    imports: [CommonModule, FormsModule, BackofficeLayoutComponent, BackofficeOverlayDirective, IconComponent],
    template: `
    <app-backoffice-layout active="banners">
      <div class="bo-head">
        <div>
          <h1>Banner</h1>
          <p>Atur gambar yang tampil di landing page: foto utama (hero) dan foto Life at Sarinah.</p>
        </div>
        <div class="bo-actions">
          <button class="btn btn-secondary" type="button" (click)="load()"><app-icon name="history" [size]="16"></app-icon> Muat ulang</button>
          <button class="btn btn-primary" type="button" (click)="openForm()"><app-icon name="plus" [size]="16"></app-icon> Tambah gambar</button>
        </div>
      </div>
    
      <section class="table-card responsive">
        <div class="table-meta"><span><strong>{{ rows.length }}</strong> gambar</span>@if (loading) {
        <span>Memuat…</span>
      }</div>
      @if (error) {
        <div class="alert alert-error" role="alert" style="margin: 0 18px 12px"><app-icon name="alert"></app-icon><span>{{ error }}</span></div>
      }
      <div class="table-wrap">
        <table class="table">
          <thead><tr><th>#</th><th>Gambar</th><th>Nama</th><th>Kategori</th><th>Urutan</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody>
            @for (b of rows; track b; let i = $index) {
              <tr>
                <td>{{ i + 1 }}</td>
                <td>@if (thumbs[b.id]) {
                  <img class="banner-thumb" [src]="thumbs[b.id]" [alt]="b.name">
                }</td>
                <td><strong>{{ b.name }}</strong></td>
                <td>{{ categoryLabel(b) }}</td>
                <td>{{ b.sequence }}</td>
                <td><span class="tag" [ngClass]="b.active ? 'tag-positive' : 'tag-neutral'">{{ b.active ? 'Aktif' : 'Nonaktif' }}</span></td>
                <td class="actions">
                  <div class="row-actions">
                    <button class="icon-btn" (click)="openPreview(b)" [attr.aria-label]="'Lihat ' + b.name" title="Lihat"><app-icon name="eye" [size]="16"></app-icon></button>
                    <button class="icon-btn" (click)="openForm(b)" [attr.aria-label]="'Ubah ' + b.name" title="Ubah"><app-icon name="edit" [size]="16"></app-icon></button>
                    <button class="icon-btn" (click)="deleteTarget = b; deleteError = ''" [attr.aria-label]="'Hapus ' + b.name" title="Hapus"><app-icon name="trash" [size]="16"></app-icon></button>
                  </div>
                </td>
              </tr>
            }
            @if (!rows.length && !loading) {
              <tr><td colspan="7" class="empty-cell">Belum ada gambar. Landing page memakai foto bawaan sampai Mas menambahkan gambar di sini.</td></tr>
            }
          </tbody>
        </table>
      </div>
      <div class="cards">
        @for (b of rows; track b) {
          <article>
            <div class="card-head"><div class="person">@if (thumbs[b.id]) {
              <img class="banner-thumb" [src]="thumbs[b.id]" [alt]="b.name">
              }<div><strong>{{ b.name }}</strong><small>{{ categoryLabel(b) }} · urutan {{ b.sequence }}</small></div></div>
              <span class="tag" [ngClass]="b.active ? 'tag-positive' : 'tag-neutral'">{{ b.active ? 'Aktif' : 'Nonaktif' }}</span></div>
              <div class="card-actions">
                <button class="btn btn-secondary btn-sm" (click)="openForm(b)">Ubah</button>
                <button class="btn btn-secondary btn-sm" (click)="deleteTarget = b; deleteError = ''">Hapus</button>
              </div>
            </article>
          }
        </div>
      </section>
    
      @if (formOpen) {
        <div class="drawer-backdrop" (click)="closeOnBackdrop($event)">
          <aside class="drawer" [boOverlay]="true" (overlayClose)="formOpen = false" role="dialog" aria-modal="true" aria-labelledby="banner-form-title">
            <header class="drawer-head">
              <div><h2 id="banner-form-title">{{ editing ? 'Ubah gambar' : 'Tambah gambar' }}</h2><p>Gambar tampil di landing page bila statusnya aktif.</p></div>
              <button type="button" class="icon-btn" (click)="formOpen = false" aria-label="Tutup"><app-icon name="x"></app-icon></button>
            </header>
            <form class="drawer-body" (ngSubmit)="save()" #f="ngForm">
              <div class="form-grid">
                <label class="field span-2">Nama gambar<input [(ngModel)]="form.name" name="name" required maxlength="200" placeholder="Contoh: Foto hero Oktober"></label>
                <label class="field">Kategori
                  <select [(ngModel)]="form.category" name="category">
                    <option value="HERO">Hero (foto utama)</option>
                    <option value="LIFE">Life at Sarinah</option>
                    <option value="LOGO_PARTNER">Logo Danantara (footer)</option>
                    <option value="LOGO_BRAND">Logo Sarinah (header, footer, login)</option>
                    <option value="LOGIN_IMAGE">Gambar halaman login</option>
                    <option value="VALUE">Kartu alasan bergabung (gambar kecil)</option>
                  </select>
                </label>
                @if (form.category === 'VALUE') {
                  <label class="field">Kartu
                    <select [(ngModel)]="form.groupKey" name="groupKey" required>
                      <option value="">Pilih kartu</option>
                      @for (v of valueCards; track v.key) {
                        <option [value]="v.key">{{ v.label }}</option>
                      }
                    </select>
                  </label>
                }
                @if (form.category === 'LIFE') {
                  <label class="field">Program (kartu)
                    <select [(ngModel)]="form.groupKey" name="groupKey" required>
                      <option value="">Pilih program</option>
                      @for (p of programs; track p) {
                        <option [value]="p.key">{{ p.title }}</option>
                      }
                    </select>
                  </label>
                }
                <label class="field">Urutan<input type="number" min="1" max="999" [(ngModel)]="form.sequence" name="sequence" required></label>
                <label class="field span-2">Teks alternatif <span class="opt">(untuk pembaca layar, opsional)</span><input [(ngModel)]="form.altText" name="altText" maxlength="300"></label>
                <label class="check span-2"><input type="checkbox" [(ngModel)]="form.active" name="active"><span>Aktif (tampil di landing page)</span></label>
                <div class="field span-2">
                  <span>Gambar @if (editing) {
                    <span class="opt">(kosongkan untuk tetap memakai gambar saat ini)</span>
                  }</span>
                  <input type="file" accept="image/jpeg,image/png,image/webp" (change)="pick($event)" aria-label="Pilih gambar">
                  <small class="muted">JPG, PNG, atau WebP, maksimal 25 MB; foto besar otomatis diperkecil ke 3000 px tanpa jadi buram. Foto Life at Sarinah paling pas rasio 3:2, minimal 1800 × 1200 px agar tidak buram; hero rasio sekitar 4:3, minimal 1600 px lebarnya. Unggah file asli dari kamera/Drive, bukan hasil screenshot atau foto dari WhatsApp. Logo paling pas PNG transparan; bila ada beberapa logo aktif di kategori yang sama, yang urutannya terkecil dipakai.</small>
                  @if (previewUrl) {
                    <img class="banner-preview" [src]="previewUrl" alt="Pratinjau gambar">
                    @if (pickedSize) {
                      <small class="muted">Ukuran gambar: {{ pickedSize.w }} × {{ pickedSize.h }} px</small>
                    }
                  }
                  @if (lowRes(); as minW) {
                    <div class="alert alert-warning" role="status"><app-icon name="alert"></app-icon>
                      <span>Gambar ini kecil ({{ pickedSize!.w }} px lebarnya), jadi akan terlihat buram di landing page. Sebaiknya pakai file asli minimal {{ minW }} px lebarnya.</span>
                    </div>
                  }
                </div>
              </div>
              @if (formError) {
                <div class="alert alert-error" role="alert"><app-icon name="alert"></app-icon><span>{{ formError }}</span></div>
              }
            </form>
            <footer class="drawer-foot">
              <button class="btn btn-secondary" type="button" (click)="formOpen = false">Batal</button>
              <button class="btn btn-primary" type="button" (click)="save()" [disabled]="saving">{{ saving ? 'Menyimpan…' : 'Simpan' }}</button>
            </footer>
          </aside>
        </div>
      }
    
      @if (viewing) {
        <div class="drawer-backdrop" (click)="viewing = null">
          <aside class="drawer wide" [boOverlay]="true" (overlayClose)="viewing = null" role="dialog" aria-modal="true" aria-label="Pratinjau gambar" (click)="$event.stopPropagation()">
            <header class="drawer-head"><div><h2>{{ viewing.name }}</h2><p>{{ categoryLabel(viewing) }}</p></div>
            <button type="button" class="icon-btn" (click)="viewing = null" aria-label="Tutup"><app-icon name="x"></app-icon></button></header>
            <div class="drawer-body">@if (thumbs[viewing.id]) {
              <img class="banner-preview" [src]="thumbs[viewing.id]" [alt]="viewing.name">
            }</div>
          </aside>
        </div>
      }
    
      @if (deleteTarget) {
        <div class="modal-backdrop" (click)="deleteTarget = null">
          <section class="modal" role="alertdialog" aria-modal="true" aria-labelledby="del-banner" (click)="$event.stopPropagation()" style="max-width: 440px">
            <header class="drawer-head"><div><h2 id="del-banner">Hapus gambar?</h2><p>{{ deleteTarget.name }}</p></div></header>
            <div class="modal-body">
              <p>Gambar yang dihapus tidak bisa dikembalikan. Bila ingin menyembunyikan saja, ubah statusnya menjadi nonaktif.</p>
              @if (deleteError) {
                <div class="alert alert-error" role="alert"><app-icon name="alert"></app-icon><span>{{ deleteError }}</span></div>
              }
            </div>
            <footer class="modal-foot">
              <button class="btn btn-secondary" (click)="deleteTarget = null" [disabled]="deleting">Batal</button>
              <button class="btn btn-danger" (click)="confirmDelete()" [disabled]="deleting">{{ deleting ? 'Menghapus…' : 'Hapus gambar' }}</button>
            </footer>
          </section>
        </div>
      }
    </app-backoffice-layout>
    `
})
export class BackofficeBannersComponent implements OnInit, OnDestroy {
  rows: any[] = [];
  thumbs: Record<string, string> = {};
  programs: Array<{ key: string; title: string }> = DEFAULT_LIFE_PROGRAMS;
  /** Kartu "Alasan bergabung" untuk gambar kecil (kategori VALUE). */
  valueCards: Array<{ key: string; label: string }> = DEFAULT_VALUES.map((v, i) => ({ key: 'value-' + (i + 1), label: `Kartu ${i + 1} · ${v.title}` }));
  loading = false;
  error = '';

  formOpen = false;
  editing: any = null;
  form = this.blankForm();
  file: File | null = null;
  previewUrl = '';
  pickedSize: { w: number; h: number } | null = null;
  formError = '';
  saving = false;
  viewing: any = null;
  deleteTarget: any = null;
  deleteError = '';
  deleting = false;

  constructor(private api: BackofficeApiService, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.load();
    this.api.siteContent('LIFE_PROGRAMS').subscribe({
      next: (c) => { if (Array.isArray(c?.value) && c.value.length) this.programs = c.value; },
    });
    this.api.siteContent('VALUES').subscribe({
      next: (c) => { if (Array.isArray(c?.value) && c.value.length) this.valueCards = c.value.map((v: any, i: number) => ({ key: 'value-' + (i + 1), label: `Kartu ${i + 1} · ${v.title}` })); },
    });
  }

  ngOnDestroy(): void {
    Object.values(this.thumbs).forEach((url) => URL.revokeObjectURL(url));
    if (this.previewUrl) URL.revokeObjectURL(this.previewUrl);
  }

  private blankForm() {
    return { name: '', category: 'LIFE', groupKey: '', altText: '', sequence: 1, active: true };
  }

  load(): void {
    this.loading = true;
    this.error = '';
    this.api.siteBanners().subscribe({
      next: (rows) => {
        this.rows = rows || [];
        this.loading = false;
        this.rows.forEach((b) => this.loadThumb(b));
      },
      error: () => { this.loading = false; this.error = 'Daftar gambar belum bisa dimuat. Coba lagi.'; },
    });
  }

  private loadThumb(b: any): void {
    this.api.siteBannerImage(b.id).subscribe({
      next: (blob) => {
        const old = this.thumbs[b.id];
        if (old) URL.revokeObjectURL(old);
        this.thumbs = { ...this.thumbs, [b.id]: URL.createObjectURL(blob) };
      },
    });
  }

  categoryLabel(b: any): string {
    if (b.category === 'HERO') return 'Hero (foto utama)';
    if (b.category === 'LOGO_PARTNER') return 'Logo Danantara (footer)';
    if (b.category === 'LOGO_BRAND') return 'Logo Sarinah';
    if (b.category === 'LOGIN_IMAGE') return 'Gambar halaman login';
    if (b.category === 'VALUE') return 'Kartu alasan bergabung · ' + (b.groupKey || '').replace('value-', 'Kartu ');
    const program = this.programs.find((p) => p.key === b.groupKey);
    return 'Life at Sarinah · ' + (program?.title || b.groupKey);
  }

  openForm(b?: any): void {
    this.editing = b || null;
    this.form = b ? { name: b.name, category: b.category, groupKey: b.groupKey || '', altText: b.altText || '', sequence: b.sequence, active: b.active } : this.blankForm();
    this.file = null;
    this.setPreview(null);
    this.formError = '';
    this.formOpen = true;
  }

  closeOnBackdrop(event: MouseEvent): void {
    if ((event.target as HTMLElement).classList.contains('drawer-backdrop')) this.formOpen = false;
  }

  openPreview(b: any): void {
    this.viewing = b;
  }

  pick(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0] || null;
    this.formError = '';
    if (file && file.size > 25 * 1024 * 1024) {
      this.formError = 'Ukuran gambar maksimal 25 MB.';
      (event.target as HTMLInputElement).value = '';
      this.file = null;
      this.setPreview(null);
      return;
    }
    this.file = file;
    this.setPreview(file);
  }

  private setPreview(file: File | null): void {
    if (this.previewUrl) URL.revokeObjectURL(this.previewUrl);
    this.previewUrl = file ? URL.createObjectURL(file) : '';
    this.pickedSize = null;
    if (this.previewUrl) {
      const url = this.previewUrl;
      const img = new Image();
      img.onload = () => { if (this.previewUrl === url) { this.pickedSize = { w: img.naturalWidth, h: img.naturalHeight }; this.cdr.markForCheck(); } };
      img.src = url;
    }
  }

  /** Lebar minimum (px) supaya gambar tetap tajam di landing page; null bila gambar sudah cukup besar. */
  lowRes(): number | null {
    if (!this.pickedSize) return null;
    const min = this.form.category === 'LIFE' ? 1800 : this.form.category === 'HERO' || this.form.category === 'LOGIN_IMAGE' ? 1600 : 0;
    return min && this.pickedSize.w < min ? min : null;
  }

  save(): void {
    this.formError = '';
    if (!this.form.name.trim()) { this.formError = 'Nama wajib diisi.'; return; }
    if (this.form.category === 'LIFE' && !this.form.groupKey) { this.formError = 'Pilih program Life at Sarinah.'; return; }
    if (this.form.category === 'VALUE' && !this.form.groupKey) { this.formError = 'Pilih kartu alasan bergabung.'; return; }
    if (!this.editing && !this.file) { this.formError = 'Pilih gambar yang akan diunggah.'; return; }
    const data = new FormData();
    data.append('name', this.form.name.trim());
    data.append('category', this.form.category);
    if (this.form.category === 'LIFE' || this.form.category === 'VALUE') data.append('groupKey', this.form.groupKey);
    data.append('altText', this.form.altText || '');
    data.append('sequence', String(this.form.sequence || 1));
    data.append('active', String(this.form.active));
    if (this.file) data.append('image', this.file);
    this.saving = true;
    this.api.saveSiteBanner(this.editing?.id || null, data).subscribe({
      next: () => { this.saving = false; this.formOpen = false; this.load(); },
      error: (err) => { this.saving = false; this.formError = apiErrorMessage(err, 'Gambar belum tersimpan. Coba lagi.'); },
    });
  }

  confirmDelete(): void {
    if (!this.deleteTarget) return;
    this.deleting = true;
    this.api.deleteSiteBanner(this.deleteTarget.id).subscribe({
      next: () => { this.deleting = false; this.deleteTarget = null; this.load(); },
      error: (err) => { this.deleting = false; this.deleteError = apiErrorMessage(err, 'Gambar belum bisa dihapus.'); },
    });
  }
}
