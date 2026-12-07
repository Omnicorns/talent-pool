import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BackofficeApiService } from '../core/service/api/backoffice-api.service';
import { IconComponent } from './icon.component';

interface Bucket { label: string; count: number; }
interface Demo {
  total: number; education: Bucket[]; area: Bucket[]; age: Bucket[]; gender: Bucket[]; university: Bucket[];
  years: number[]; categories: string[]; jobs: unknown[]; areaOptions?: string[]; universityOptions?: string[];
}
type Dim = 'education' | 'gender' | 'age' | 'area' | 'university';

const DIM_LABEL: Record<Dim, string> = { education: 'Pendidikan', gender: 'Gender', age: 'Usia', area: 'Area', university: 'Universitas' };
const LEVELS = ['SMA/SMK', 'D1', 'D2', 'D3', 'D4', 'S1', 'S2', 'S3', 'Tidak diisi'];
const AGES = ['< 20', '20–24', '25–29', '30–34', '35–39', '40+', 'Tidak diisi'];
const GENDER_COLOR: Record<string, string> = { 'Laki-laki': '#1d5fa8', 'Perempuan': '#b91c24' };
const NOT_CLICKABLE = new Set(['Lainnya']);

/**
 * Demografi kandidat Talent Pool dengan filter: tahun bergabung, pendidikan, gender, usia, area, universitas.
 * Filter juga bisa dipilih dengan mengklik batang grafik (saring silang, bisa lebih dari satu).
 */
@Component({
  selector: 'app-demographics-panel',
  imports: [FormsModule, IconComponent],
  template: `
  <section class="dg" aria-labelledby="dg-title">
    <div class="dg-head">
      <div>
        <h2 id="dg-title">Demografi Kandidat</h2>
        <p class="dg-sub">{{ num(data?.total) }} kandidat{{ hasFilter ? ' sesuai filter' : ' di Talent Pool' }} · pilih filter atau klik batang grafik</p>
      </div>
      <div class="dg-filters">
        <label>Tahun bergabung
          <select [ngModel]="year" (ngModelChange)="year = $event; load()" aria-label="Tahun bergabung">
            <option [ngValue]="null">Semua tahun</option>
            @for (y of data?.years || []; track y) { <option [ngValue]="y">{{ y }}</option> }
          </select>
        </label>
        @for (f of filterDefs; track f.dim) {
          <label>{{ f.label }}
            <select [ngModel]="selectValue(f.dim)" (ngModelChange)="pick(f.dim, $event)" [attr.aria-label]="f.label">
              <option value="">Semua</option>
              @if (picked[f.dim].size > 1) { <option value="__multi" disabled>{{ picked[f.dim].size }} dipilih</option> }
              @for (o of options(f.dim); track o) { <option [value]="o">{{ o }}{{ f.dim === 'age' && o !== 'Tidak diisi' ? ' tahun' : '' }}</option> }
            </select>
          </label>
        }
      </div>
    </div>

    @if (chips.length) {
      <div class="dg-chips" aria-label="Filter aktif">
        @for (c of chips; track c.dim + c.value) {
          <button type="button" class="dg-chip" (click)="toggle(c.dim, c.value)" [attr.aria-label]="'Hapus filter ' + c.text">
            {{ c.text }} <app-icon name="x" [size]="14"></app-icon>
          </button>
        }
        <button type="button" class="dg-reset" (click)="resetAll()">Reset semua filter</button>
      </div>
    } @else if (hasFilter) {
      <div class="dg-chips"><button type="button" class="dg-reset" (click)="resetAll()">Reset semua filter</button></div>
    }

    @if (error) {
      <p class="dg-empty" role="alert">{{ error }}</p>
    } @else if (!data) {
      <p class="dg-empty">Memuat…</p>
    } @else {
      <div class="dg-grid" [class.loading]="loading">
        <!-- Pendidikan -->
        <article class="dg-card">
          <h3>Pendidikan terakhir</h3>
          @if (hasData(data.education)) {
            <div class="dg-cols" role="group" aria-label="Pendidikan terakhir">
              @for (b of shown('education', data.education); track b.label) {
                <button type="button" class="dg-col" [class.on]="isOn('education', b.label)" [class.dim]="dimmed('education', b.label)"
                  [disabled]="!b.count && !isOn('education', b.label)" (click)="toggle('education', b.label)"
                  [attr.aria-pressed]="isOn('education', b.label)" [attr.aria-label]="b.label + ': ' + b.count + ' kandidat'">
                  <b>{{ b.count || '' }}</b>
                  <span class="dg-colbar" [style.height.%]="pct(b.count, data.education, true)"></span>
                  <small>{{ b.label }}</small>
                </button>
              }
            </div>
          } @else { <p class="dg-empty">Belum ada data.</p> }
        </article>

        <!-- Gender -->
        <article class="dg-card">
          <h3>Gender</h3>
          @if (hasData(data.gender)) {
            <div class="dg-donut-wrap">
              <div class="dg-donut" [style.background]="donut(data.gender)" role="img" [attr.aria-label]="summary(data.gender)">
                <div><strong>{{ num(sum(data.gender)) }}</strong><small>kandidat</small></div>
              </div>
              <ul class="dg-legend">
                @for (b of data.gender; track b.label) {
                  <li>
                    <button type="button" [class.on]="isOn('gender', b.label)" [class.dim]="dimmed('gender', b.label)"
                      [disabled]="!b.count && !isOn('gender', b.label)" (click)="toggle('gender', b.label)" [attr.aria-pressed]="isOn('gender', b.label)">
                      <i [style.background]="genderColor(b.label)"></i><span>{{ b.label }}</span><b>{{ b.count }}</b><small>{{ share(b.count, data.gender) }}</small>
                    </button>
                  </li>
                }
              </ul>
            </div>
          } @else { <p class="dg-empty">Belum ada data.</p> }
        </article>

        <!-- Usia -->
        <article class="dg-card">
          <h3>Usia</h3>
          @if (hasData(data.age)) {
            <div class="dg-cols" role="group" aria-label="Kelompok usia">
              @for (b of shown('age', data.age); track b.label) {
                <button type="button" class="dg-col age" [class.on]="isOn('age', b.label)" [class.dim]="dimmed('age', b.label)"
                  [disabled]="!b.count && !isOn('age', b.label)" (click)="toggle('age', b.label)"
                  [attr.aria-pressed]="isOn('age', b.label)" [attr.aria-label]="b.label + ' tahun: ' + b.count + ' kandidat'">
                  <b>{{ b.count || '' }}</b>
                  <span class="dg-colbar" [style.height.%]="pct(b.count, data.age, true)"></span>
                  <small>{{ b.label }}</small>
                </button>
              }
            </div>
          } @else { <p class="dg-empty">Belum ada data.</p> }
        </article>

        <!-- Area -->
        <article class="dg-card">
          <h3>Area <small>(kota/kabupaten KTP)</small></h3>
          @if (hasData(data.area)) {
            <ul class="dg-bars">
              @for (b of nonZero(data.area); track b.label) {
                <li>
                  <button type="button" [class.on]="isOn('area', b.label)" [class.dim]="dimmed('area', b.label)" [class.muted]="b.label === 'Lainnya' || b.label === 'Tidak diisi'"
                    [disabled]="notClickable(b.label)" (click)="toggle('area', b.label)" [attr.aria-pressed]="isOn('area', b.label)">
                    <span class="dg-label" [title]="b.label">{{ b.label }}</span>
                    <span class="dg-track"><span class="dg-fill" [style.width.%]="pct(b.count, data.area)"></span></span>
                    <b>{{ b.count }}</b>
                  </button>
                </li>
              }
            </ul>
          } @else { <p class="dg-empty">Belum ada data.</p> }
        </article>

        <!-- Universitas -->
        <article class="dg-card dg-wide">
          <h3>Universitas <small>(pendidikan terakhir D1 ke atas, 10 teratas)</small></h3>
          @if (hasData(data.university)) {
            <ul class="dg-bars two">
              @for (b of data.university; track b.label) {
                <li>
                  <button type="button" class="uni-row" [class.on]="isOn('university', b.label)" [class.dim]="dimmed('university', b.label)" [class.muted]="b.label === 'Lainnya'"
                    [disabled]="notClickable(b.label)" (click)="toggle('university', b.label)" [attr.aria-pressed]="isOn('university', b.label)">
                    <span class="dg-label" [title]="b.label">{{ b.label }}</span>
                    <span class="dg-track"><span class="dg-fill uni" [style.width.%]="pct(b.count, data.university)"></span></span>
                    <b>{{ b.count }}</b>
                  </button>
                </li>
              }
            </ul>
          } @else { <p class="dg-empty">Belum ada data universitas{{ hasFilter ? ' untuk filter ini' : '' }}.</p> }
        </article>
      </div>
    }
  </section>
  `,
  styles: [`
    :host { display: block; }
    .dg { background: #fff; border-radius: 16px; padding: 20px; box-shadow: 0 1px 4px rgba(0,0,0,.06); }
    .dg-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap; }
    .dg h2 { margin: 0; font-size: 18px; }
    .dg-sub { margin: 2px 0 0; font-size: 13px; color: #6f6561; }
    .dg-filters { display: flex; gap: 10px; flex-wrap: wrap; align-items: flex-end; }
    .dg-filters label { display: grid; gap: 4px; font-size: 12.5px; font-weight: 600; color: #5b524e; }
    .dg-filters select { min-height: 40px; min-width: 130px; max-width: 200px; }
    .dg-head { flex-direction: column; }
    .dg-filters { width: 100%; display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); }
    .dg-filters select { width: 100%; max-width: none; min-width: 0; }
    .dg-chips { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-top: 14px; }
    .dg-chip { display: inline-flex; align-items: center; gap: 6px; padding: 5px 8px 5px 12px; border: 1px solid #b91c24; color: #8a1118; background: #fdf0f0; border-radius: 999px; font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; }
    .dg-reset { border: 0; background: none; color: #b91c24; font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; padding: 4px; }
    .dg-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; margin-top: 16px; transition: opacity .15s; }
    .dg-grid.loading { opacity: .55; }
    .dg-card { border: 1px solid #efe7e3; border-radius: 14px; padding: 16px; min-width: 0; }
    .dg-wide { grid-column: 1 / -1; }
    .dg-card h3 { margin: 0 0 14px; font-size: 15px; }
    .dg-card h3 small { font-weight: 400; color: #8a807b; font-size: 12px; }
    .dg-empty { text-align: center; color: #8a807b; padding: 30px 0; margin: 0; }
    button:disabled { cursor: default; }

    .dg-cols { display: flex; align-items: stretch; gap: 8px; height: 190px; }
    .dg-col { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 6px; border: 0; background: none; padding: 4px 0 0; border-radius: 8px; font: inherit; cursor: pointer; }
    .dg-col:not(:disabled):hover { background: #faf6f4; }
    .dg-col b { font-size: 13px; min-height: 16px; }
    .dg-colbar { width: 70%; max-width: 44px; background: #b91c24; border-radius: 6px 6px 2px 2px; min-height: 2px; transition: height .3s ease, opacity .15s; }
    .dg-col.age .dg-colbar { background: #d97706; }
    .dg-col small { font-size: 12px; color: #5b524e; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
    .dg-col:disabled .dg-colbar { background: #ece6e2; }
    .dg-col:disabled small, .dg-col:disabled b { color: #b9b0ab; }
    .dg-col.on { background: #fdf0f0; box-shadow: inset 0 0 0 1.5px #b91c24; }
    .dg-col.age.on { background: #fff7eb; box-shadow: inset 0 0 0 1.5px #d97706; }
    .dg-col.dim .dg-colbar { opacity: .3; }

    .dg-donut-wrap { display: flex; align-items: center; gap: 24px; flex-wrap: wrap; min-height: 190px; }
    .dg-donut { width: 150px; height: 150px; border-radius: 50%; display: grid; place-items: center; flex: none; }
    .dg-donut > div { width: 96px; height: 96px; border-radius: 50%; background: #fff; display: flex; flex-direction: column; align-items: center; justify-content: center; }
    .dg-donut strong { font-size: 22px; line-height: 1.1; }
    .dg-donut small { color: #6f6561; font-size: 12px; }
    .dg-legend { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; flex: 1; min-width: 180px; }
    .dg-legend button { width: 100%; display: grid; grid-template-columns: 12px 1fr auto 40px; align-items: center; gap: 10px; border: 0; background: none; padding: 8px 10px; border-radius: 10px; font: inherit; font-size: 14px; text-align: left; cursor: pointer; }
    .dg-legend button:not(:disabled):hover { background: #faf6f4; }
    .dg-legend i { width: 12px; height: 12px; border-radius: 3px; }
    .dg-legend small { color: #8a807b; text-align: right; }
    .dg-legend button.on { background: #fdf0f0; box-shadow: inset 0 0 0 1.5px #b91c24; }
    .dg-legend button.dim { opacity: .45; }

    .dg-bars { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
    .dg-bars.two { grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 24px; }
    .dg-bars button, .dg-row { width: 100%; display: grid; grid-template-columns: minmax(80px, 150px) 1fr 34px; align-items: center; gap: 10px; border: 0; background: none; padding: 6px 8px; border-radius: 8px; font: inherit; font-size: 13.5px; text-align: left; }
    .dg-bars button { cursor: pointer; }
    .dg-bars button:not(:disabled):hover { background: #faf6f4; }
    .dg-bars button.on { background: #fdf0f0; box-shadow: inset 0 0 0 1.5px #b91c24; }
    .dg-bars button.dim { opacity: .45; }
    .dg-label { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .dg-track { height: 10px; background: #f5f3f1; border-radius: 999px; overflow: hidden; }
    .dg-fill { display: block; height: 100%; background: #0f766e; border-radius: 999px; min-width: 6px; transition: width .3s ease; }
    .dg-fill.uni { background: #7c3aed; }
    .dg-bars b, .dg-row b { text-align: right; font-variant-numeric: tabular-nums; }
    .muted .dg-label, .muted b { color: #8a807b; font-weight: 400; }
    .muted .dg-fill { background: #d6d3d1; }
    button:focus-visible { outline: 2px solid #b91c24; outline-offset: 1px; }
    @media (prefers-reduced-motion: reduce) { .dg-colbar, .dg-fill, .dg-grid { transition: none; } }
    @media (max-width: 1100px) { .dg-filters { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
    @media (max-width: 900px) { .dg-grid { grid-template-columns: 1fr; } .dg-bars.two { grid-template-columns: 1fr; } }
    @media (max-width: 560px) { .dg-filters { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @media (max-width: 480px) { .dg-cols { gap: 2px; } .dg-col small { font-size: 10.5px; } }
  `],
})
export class DemographicsPanelComponent implements OnInit {
  data: Demo | null = null;
  error = '';
  loading = false;
  year: number | null = null;
  picked: Record<Dim, Set<string>> = { education: new Set(), gender: new Set(), age: new Set(), area: new Set(), university: new Set() };
  readonly filterDefs: { dim: Dim; label: string }[] = [
    { dim: 'education', label: 'Pendidikan' },
    { dim: 'gender', label: 'Gender' },
    { dim: 'age', label: 'Usia' },
    { dim: 'area', label: 'Area' },
    { dim: 'university', label: 'Universitas' },
  ];
  private seq = 0;

  constructor(private api: BackofficeApiService) {}

  ngOnInit(): void { this.load(); }

  load(): void {
    const id = ++this.seq;
    this.loading = true;
    this.error = '';
    this.api.demographics({
      year: this.year,
      education: [...this.picked.education], gender: [...this.picked.gender], age: [...this.picked.age], area: [...this.picked.area],
      university: [...this.picked.university],
    }).subscribe({
      next: (data: Demo) => { if (id === this.seq) { this.data = data; this.loading = false; } },
      error: () => { if (id === this.seq) { this.loading = false; this.error = 'Demografi gagal dimuat. Coba muat ulang halaman.'; } },
    });
  }


  /** Pilihan dropdown tiap dimensi. */
  options(dim: Dim): string[] {
    switch (dim) {
      case 'education': return LEVELS;
      case 'age': return AGES;
      case 'gender': return ['Laki-laki', 'Perempuan', 'Tidak diisi'];
      case 'area': return [...(this.data?.areaOptions || []), 'Tidak diisi'];
      case 'university': return this.data?.universityOptions || [];
    }
  }
  selectValue(dim: Dim): string {
    const set = this.picked[dim];
    return set.size === 0 ? '' : set.size === 1 ? [...set][0] : '__multi';
  }
  /** Dropdown memilih satu nilai (menggantikan pilihan dari klik grafik pada dimensi itu). */
  pick(dim: Dim, value: string): void {
    if (value === '__multi') return;
    this.picked = { ...this.picked, [dim]: value ? new Set([value]) : new Set<string>() };
    this.load();
  }

  get hasFilter(): boolean {
    return this.year != null || this.chips.length > 0;
  }

  get chips(): { dim: Dim; value: string; text: string }[] {
    return (Object.keys(this.picked) as Dim[]).flatMap((dim) =>
      [...this.picked[dim]].map((value) => ({ dim, value, text: `${DIM_LABEL[dim]}: ${value}${dim === 'age' && value !== 'Tidak diisi' ? ' th' : ''}` })));
  }

  toggle(dim: Dim, value: string): void {
    if (NOT_CLICKABLE.has(value)) return;
    const next = new Set(this.picked[dim]);
    if (next.has(value)) next.delete(value); else next.add(value);
    this.picked = { ...this.picked, [dim]: next };
    this.load();
  }

  resetAll(): void {
    this.year = null;
    this.picked = { education: new Set(), gender: new Set(), age: new Set(), area: new Set(), university: new Set() };
    this.load();
  }

  isOn(dim: Dim, value: string): boolean { return this.picked[dim].has(value); }
  /** Saat ada pilihan di grafik itu, batang lain dipudarkan. */
  dimmed(dim: Dim, value: string): boolean { return this.picked[dim].size > 0 && !this.picked[dim].has(value); }
  notClickable(label: string): boolean { return NOT_CLICKABLE.has(label); }

  /** Kolom berisi 0 disembunyikan, kecuali sedang dipilih sebagai filter. */
  shown(dim: Dim, list: Bucket[]): Bucket[] { return list.filter((b) => b.count > 0 || this.isOn(dim, b.label)); }
  nonZero(list: Bucket[]): Bucket[] { return list.filter((b) => b.count > 0); }
  hasData(list: Bucket[] | undefined): boolean { return !!list?.some((b) => b.count > 0); }
  sum(list: Bucket[]): number { return list.reduce((s, b) => s + b.count, 0); }
  pct(count: number, list: Bucket[], column = false): number {
    const max = Math.max(1, ...list.map((b) => b.count));
    return count ? Math.max(column ? 3 : 4, (count / max) * (column ? 82 : 100)) : (column ? 1.5 : 0);
  }
  share(count: number, list: Bucket[]): string {
    const total = this.sum(list);
    return total ? Math.round((count / total) * 100) + '%' : '0%';
  }
  genderColor(label: string): string { return GENDER_COLOR[label] || '#d6d3d1'; }
  donut(list: Bucket[]): string {
    const total = this.sum(list);
    if (!total) return '#f1e6e4';
    let from = 0;
    const parts = list.filter((b) => b.count).map((b) => {
      const to = from + (b.count / total) * 360;
      const color = this.dimmed('gender', b.label) ? '#ece6e2' : this.genderColor(b.label);
      const part = `${color} ${from}deg ${to}deg`;
      from = to;
      return part;
    });
    return `conic-gradient(${parts.join(', ')})`;
  }
  summary(list: Bucket[]): string { return list.map((b) => `${b.label} ${b.count}`).join(', '); }
  num(v: number | null | undefined): string { return v == null ? '–' : new Intl.NumberFormat('id-ID').format(v); }
}
