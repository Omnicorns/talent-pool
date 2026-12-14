import { Component, ElementRef, HostListener, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BackofficeApiService } from '../core/service/api/backoffice-api.service';
import { IconComponent } from './icon.component';

interface JobOption { id: string; title: string; department: string | null; status: string; openings: number; }
interface MonthPoint {
  month: string; candidates: number; applications: number;
  screening?: number; assessment?: number; interview?: number; offer?: number; hired?: number; rejected?: number;
}
type SeriesKey = 'candidates' | 'applications' | 'screening' | 'assessment' | 'interview' | 'offer' | 'hired' | 'rejected';
interface Annual {
  year: number; years: number[]; jobs: JobOption[];
  talentPoolCandidates: number; openJobs: number; openPositions: number;
  applicants: number; applications: number; hired: number; monthly: MonthPoint[];
  categories?: string[]; stageTotals?: Record<string, number>;
}

/** Garis grafik. Tahap = lamaran yang dipindah ke tahap itu pada bulan tersebut. */
const SERIES: { key: SeriesKey; label: string; color: string; dash?: boolean; on: boolean }[] = [
  { key: 'candidates', label: 'Kandidat bergabung ke Talent Pool', color: '#b91c24', on: true },
  { key: 'applications', label: 'Lamaran masuk', color: '#1d5fa8', dash: true, on: true },
  { key: 'screening', label: 'Screening', color: '#0f766e', on: false },
  { key: 'assessment', label: 'Assessment', color: '#7c3aed', on: false },
  { key: 'interview', label: 'Interview', color: '#d97706', on: true },
  { key: 'offer', label: 'Penawaran', color: '#be185d', on: false },
  { key: 'hired', label: 'Diterima', color: '#15803d', on: true },
  { key: 'rejected', label: 'Ditolak', color: '#78716c', on: false },
];

/** Urutan dan warna status lamaran (bagan komposisi). */
const STAGES: { key: string; label: string; color: string }[] = [
  { key: 'NEW_CANDIDATE', label: 'Baru', color: '#94a3b8' },
  { key: 'SCREENING', label: 'Screening', color: '#0f766e' },
  { key: 'ASSESSMENT', label: 'Assessment', color: '#7c3aed' },
  { key: 'INTERVIEW', label: 'Interview', color: '#d97706' },
  { key: 'OFFER', label: 'Penawaran', color: '#be185d' },
  { key: 'HIRED', label: 'Diterima', color: '#15803d' },
  { key: 'REJECTED', label: 'Ditolak', color: '#78716c' },
  { key: 'WITHDRAWN', label: 'Mengundurkan diri', color: '#d6d3d1' },
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const W = 760, H = 260, PAD_L = 36, PAD_R = 12, PAD_T = 22, PAD_B = 28;

/** Rekap tahunan di Ringkasan: filter tahun + lowongan, 4 angka utama, dan grafik tren per bulan. */
@Component({
  selector: 'app-annual-summary',
  imports: [FormsModule, IconComponent],
  template: `
  <section class="an" aria-labelledby="an-title">
    <div class="an-head">
      <div>
        <h2 id="an-title">Rekap Tahunan</h2>
        <p class="an-sub">Talent pool, lowongan, dan pelamar sepanjang tahun yang dipilih</p>
      </div>
      <div class="an-filters">
        <label class="an-year">Tahun
          <select [ngModel]="year" (ngModelChange)="setYear($event)" aria-label="Tahun">
            @for (y of years; track y) { <option [ngValue]="y">{{ y }}</option> }
          </select>
        </label>
        <label class="an-year">Kategori
          <select [ngModel]="category" (ngModelChange)="setCategory($event)" aria-label="Kategori lowongan">
            <option value="">Semua kategori</option>
            @for (c of categories; track c) { <option [value]="c">{{ c }}</option> }
          </select>
        </label>
        <label class="an-year">Status lowongan
          <select [ngModel]="jobStatus" (ngModelChange)="setJobStatus($event)" aria-label="Status lowongan">
            <option value="">Semua status</option>
            <option value="PUBLISHED">Dibuka</option>
            <option value="CLOSED">Ditutup</option>
          </select>
        </label>
        <div class="an-jobs">
          <button type="button" class="an-jobs-btn" (click)="jobsOpen = !jobsOpen" [attr.aria-expanded]="jobsOpen" aria-haspopup="true">
            <app-icon name="filter" [size]="16"></app-icon>
            <span>{{ jobLabel }}</span>
            <app-icon name="chevron-down" [size]="16"></app-icon>
          </button>
          @if (jobsOpen) {
            <div class="an-pop" role="dialog" aria-label="Filter lowongan">
              <input type="search" [(ngModel)]="jobQuery" placeholder="Cari lowongan" aria-label="Cari lowongan">
              <div class="an-pop-actions">
                <button type="button" (click)="selectAll()">Pilih semua</button>
                <button type="button" (click)="clearJobs()">Kosongkan</button>
              </div>
              <ul>
                @for (job of shownJobs; track job.id) {
                  <li>
                    <label>
                      <input type="checkbox" [checked]="picked.has(job.id)" (change)="toggle(job.id)">
                      <span>{{ job.title }}<small>{{ job.department || 'Sarinah' }} · {{ job.openings }} posisi · {{ job.status === 'PUBLISHED' ? 'Dibuka' : 'Ditutup' }}</small></span>
                    </label>
                  </li>
                }
                @if (!shownJobs.length) { <li class="an-none">Tidak ada lowongan yang cocok dengan filter.</li> }
              </ul>
              <div class="an-pop-foot">
                <button type="button" class="btn btn-primary btn-sm" (click)="applyJobs()">Terapkan</button>
              </div>
            </div>
          }
        </div>
      </div>
    </div>

    @if (error) { <p class="an-error" role="alert">{{ error }}</p> }

    <div class="an-cards">
      <div class="an-card"><span>Kandidat bergabung<br>ke Talent Pool</span><strong>{{ num(data?.talentPoolCandidates) }}</strong><small>Akun baru di {{ year }}</small></div>
      <div class="an-card"><span>Lowongan<br>dibuka</span><strong>{{ num(data?.openJobs) }}</strong><small>{{ filtered ? 'Sesuai filter' : 'Semua lowongan ' + year }}</small></div>
      <div class="an-card"><span>Total posisi<br>dibutuhkan</span><strong>{{ num(data?.openPositions) }}</strong><small>Jumlah kebutuhan orang</small></div>
      <div class="an-card"><span>Kandidat<br>melamar</span><strong>{{ num(data?.applicants) }}</strong><small>{{ num(data?.applications) }} lamaran · {{ num(data?.hired) }} diterima</small></div>
    </div>

    <div class="an-chart-wrap">
      <div class="an-chart-head">
        <h3>Tren per bulan</h3>
        <div class="an-series" role="group" aria-label="Tampilkan garis">
          @for (sr of series; track sr.key) {
            <button type="button" class="an-chip" [class.on]="sr.on" [attr.aria-pressed]="sr.on" (click)="toggleSeries(sr.key)" [style.--c]="sr.color">
              <i [class.dash]="sr.dash"></i>{{ sr.label }} <b>{{ total(sr.key) }}</b>
            </button>
          }
        </div>
      </div>
      <div class="an-plot" (mouseleave)="hover = -1">
        <svg [attr.viewBox]="'0 0 ' + w + ' ' + h" class="an-chart" role="img"
          [attr.aria-label]="'Grafik per bulan tahun ' + year">
          @for (t of ticks; track t) {
            <line [attr.x1]="padL" [attr.x2]="w - padR" [attr.y1]="y(t)" [attr.y2]="y(t)" class="grid"></line>
            <text [attr.x]="padL - 8" [attr.y]="y(t) + 4" text-anchor="end" class="axis">{{ t }}</text>
          }
          @for (m of monthly; track m.month; let i = $index) {
            <text [attr.x]="x(i)" [attr.y]="h - 8" text-anchor="middle" class="axis" [class.axis-on]="i === hover">{{ monthName(i) }}</text>
          }
          @if (hover >= 0) {
            <line [attr.x1]="x(hover)" [attr.x2]="x(hover)" [attr.y1]="padT" [attr.y2]="h - padB" class="guide"></line>
          }
          @for (sr of visibleSeries; track sr.key) {
            @if (sr.key === 'applications') {
              <path [attr.d]="area(sr.key)" class="area" [style.fill]="sr.color"></path>
            }
            <path [attr.d]="line(sr.key)" class="ln" [style.stroke]="sr.color" [class.dash]="sr.dash"></path>
            @for (m of monthly; track m.month; let i = $index) {
              <circle [attr.cx]="x(i)" [attr.cy]="y(val(m, sr.key))" [attr.r]="i === hover ? 5 : 3.2" [style.fill]="sr.color" class="dot"></circle>
              @if (showLabels && val(m, sr.key) > 0) {
                <text [attr.x]="x(i)" [attr.y]="y(val(m, sr.key)) - 8" text-anchor="middle" class="vlabel" [style.fill]="sr.color">{{ val(m, sr.key) }}</text>
              }
            }
          }
          @for (m of monthly; track m.month; let i = $index) {
            <rect [attr.x]="x(i) - colW / 2" [attr.y]="padT" [attr.width]="colW" [attr.height]="h - padT - padB" class="hit" (mouseenter)="hover = i" (click)="hover = i"></rect>
          }
        </svg>
        @if (hover >= 0 && monthly[hover]; as m) {
          <div class="an-tip" [style.left.%]="tipLeft(hover)" role="status">
            <strong>{{ monthFull(hover) }} {{ year }}</strong>
            @for (sr of visibleSeries; track sr.key) {
              <span><i [style.background]="sr.color"></i>{{ sr.label }}<b>{{ val(m, sr.key) }}</b></span>
            }
          </div>
        }
      </div>
      <label class="an-labels"><input type="checkbox" [(ngModel)]="showLabels"> Tampilkan angka di grafik</label>
      <p class="an-note">Kandidat bergabung dan lamaran masuk dihitung dari tanggal daftar/melamar. Garis tahap (Screening s.d. Ditolak) menghitung lamaran yang dipindah ke tahap itu pada bulan tersebut.</p>
      <table class="sr-only">
        <caption>Data grafik per bulan {{ year }}</caption>
        <tr><th>Bulan</th>@for (sr of series; track sr.key) {<th>{{ sr.label }}</th>}</tr>
        @for (m of monthly; track m.month; let i = $index) { <tr><td>{{ monthName(i) }}</td>@for (sr of series; track sr.key) {<td>{{ val(m, sr.key) }}</td>}</tr> }
      </table>
    </div>

    <div class="an-status">
      <div class="an-status-head">
        <h3>Status lamaran {{ year }}</h3>
        <span>{{ num(data?.applications) }} lamaran{{ filtered ? ' · sesuai filter' : '' }}</span>
      </div>
      @if (stageRows.length) {
        <div class="an-stack" role="img" [attr.aria-label]="stageSummary">
          @for (r of stageRows; track r.key) {
            @if (r.count) { <span [style.flex-grow]="r.count" [style.background]="r.color" [title]="r.label + ': ' + r.count"></span> }
          }
        </div>
        <ul class="an-stage-list">
          @for (r of stageRows; track r.key) {
            <li [class.zero]="!r.count"><i [style.background]="r.color"></i><span>{{ r.label }}</span><b>{{ r.count }}</b><small>{{ pct(r.count) }}</small></li>
          }
        </ul>
      } @else {
        <p class="an-none">Belum ada lamaran di tahun ini.</p>
      }
    </div>
  </section>
  `,
  styles: [`
    :host { display: block; margin-bottom: 16px; }
    .an { background: #fff; border-radius: 16px; padding: 20px; box-shadow: 0 1px 4px rgba(0,0,0,.06); }
    .an-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; flex-wrap: wrap; margin-bottom: 16px; }
    .an h2 { margin: 0; font-size: 18px; }
    .an-sub { margin: 2px 0 0; font-size: 13px; color: #6f6561; }
    .an-filters { display: flex; gap: 10px; align-items: flex-end; flex-wrap: wrap; }
    .an-year { display: grid; gap: 4px; font-size: 12.5px; font-weight: 600; color: #5b524e; }
    .an-year select { min-width: 110px; min-height: 40px; }
    .an-jobs { position: relative; }
    .an-jobs-btn { display: inline-flex; align-items: center; gap: 8px; min-height: 40px; min-width: 220px; padding: 8px 12px; border: 1px solid #d9d0ca; border-radius: 10px; background: #fff; font: inherit; font-size: 14px; cursor: pointer; }
    .an-jobs-btn span { flex: 1; text-align: left; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 240px; }
    .an-pop { position: absolute; right: 0; top: calc(100% + 6px); z-index: 40; width: 340px; background: #fff; border: 1px solid #e5e0db; border-radius: 12px; box-shadow: 0 14px 32px rgba(31,27,24,.16); padding: 10px; display: grid; gap: 8px; }
    .an-pop input[type=search] { min-height: 38px; }
    .an-pop-actions { display: flex; gap: 12px; }
    .an-pop-actions button { border: 0; background: none; padding: 0; color: #b91c24; font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; }
    .an-pop ul { list-style: none; margin: 0; padding: 0; max-height: 260px; overflow-y: auto; }
    .an-pop li label { display: flex; gap: 10px; align-items: flex-start; padding: 7px 6px; border-radius: 8px; cursor: pointer; font-size: 14px; }
    .an-pop li label:hover { background: #f5f3f1; }
    .an-pop li input { margin-top: 2px; }
    .an-pop li small { display: block; font-size: 12px; color: #6f6561; }
    .an-none { padding: 10px 6px; color: #6f6561; font-size: 13px; }
    .an-pop-foot { display: flex; justify-content: flex-end; }
    .an-error { background: #fdecec; color: #8a1118; border-radius: 10px; padding: 10px 14px; }
    .an-cards { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 18px; }
    .an-card { border: 1px solid #efe7e3; border-radius: 14px; padding: 14px 16px; display: flex; flex-direction: column; gap: 4px; background: #fcfaf9; }
    .an-card span { font-size: 13.5px; color: #5b524e; line-height: 1.35; }
    .an-card strong { font-size: 32px; line-height: 1.15; }
    .an-card small { font-size: 12px; color: #8a807b; }
    .an-chart-wrap { border: 1px solid #efe7e3; border-radius: 14px; padding: 16px; }
    .an-chart-head { display: grid; gap: 10px; margin-bottom: 8px; }
    .an h3 { margin: 0; font-size: 15px; }
    .an-series { display: flex; flex-wrap: wrap; gap: 6px; }
    .an-chip { display: inline-flex; align-items: center; gap: 6px; padding: 5px 10px; border: 1px solid #e5e0db; border-radius: 999px; background: #fff; font: inherit; font-size: 12.5px; color: #8a807b; cursor: pointer; }
    .an-chip i { width: 14px; height: 3px; border-radius: 2px; background: #d6d3d1; }
    .an-chip i.dash { background: repeating-linear-gradient(90deg, #d6d3d1 0 4px, transparent 4px 7px); }
    .an-chip b { font-weight: 700; color: inherit; }
    .an-chip.on { color: #1f1b18; border-color: var(--c); background: color-mix(in srgb, var(--c) 8%, #fff); }
    .an-chip.on i { background: var(--c); }
    .an-chip.on i.dash { background: repeating-linear-gradient(90deg, var(--c) 0 4px, transparent 4px 7px); }
    .an-chip:focus-visible { outline: 2px solid var(--c); outline-offset: 2px; }
    .an-plot { position: relative; }
    .an-chart { width: 100%; height: auto; display: block; overflow: visible; }
    .an-chart .grid { stroke: #f0eae7; }
    .an-chart .axis { font-size: 11px; fill: #8a807b; }
    .an-chart .axis-on { fill: #1f1b18; font-weight: 700; }
    .an-chart .guide { stroke: #cfc6c1; stroke-dasharray: 3 3; }
    .an-chart .ln { fill: none; stroke-width: 2.4; stroke-linejoin: round; stroke-linecap: round; }
    .an-chart .ln.dash { stroke-dasharray: 6 4; }
    .an-chart .area { opacity: .08; }
    .an-chart .dot { stroke: #fff; stroke-width: 1.5; transition: r .12s; }
    .an-chart .vlabel { font-size: 10.5px; font-weight: 700; paint-order: stroke; stroke: #fff; stroke-width: 3px; }
    .an-chart .hit { fill: transparent; cursor: crosshair; }
    .an-tip { position: absolute; top: 6px; transform: translateX(-50%); min-width: 200px; background: #1f1b18; color: #fff; border-radius: 10px; padding: 10px 12px; font-size: 12.5px; display: grid; gap: 4px; pointer-events: none; box-shadow: 0 10px 24px rgba(0,0,0,.2); z-index: 5; }
    .an-tip strong { font-size: 13px; margin-bottom: 2px; }
    .an-tip span { display: grid; grid-template-columns: 10px 1fr auto; align-items: center; gap: 8px; }
    .an-tip i { width: 10px; height: 10px; border-radius: 3px; }
    .an-tip b { font-variant-numeric: tabular-nums; }
    .an-labels { display: inline-flex; align-items: center; gap: 8px; margin-top: 8px; font-size: 13px; color: #5b524e; cursor: pointer; }
    .an-note { margin: 6px 0 0; font-size: 12px; color: #8a807b; }
    .an-status { margin-top: 16px; border: 1px solid #efe7e3; border-radius: 14px; padding: 16px; }
    .an-status-head { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; margin-bottom: 12px; }
    .an-status-head span { font-size: 13px; color: #8a807b; }
    .an-stack { display: flex; height: 14px; border-radius: 999px; overflow: hidden; background: #f5f3f1; gap: 2px; }
    .an-stack span { min-width: 4px; }
    .an-stage-list { list-style: none; margin: 14px 0 0; padding: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px 18px; }
    .an-stage-list li { display: grid; grid-template-columns: 10px 1fr auto auto; align-items: center; gap: 8px; font-size: 13.5px; padding: 6px 0; border-bottom: 1px solid #f3eeeb; }
    .an-stage-list li.zero { color: #a8a29e; }
    .an-stage-list i { width: 10px; height: 10px; border-radius: 3px; }
    .an-stage-list b { font-variant-numeric: tabular-nums; }
    .an-stage-list small { min-width: 38px; text-align: right; color: #8a807b; font-size: 12px; }
    .an-year select { max-width: 200px; }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
    @media (max-width: 900px) { .an-cards { grid-template-columns: repeat(2, 1fr); } .an-stage-list { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @media (max-width: 520px) { .an-cards { grid-template-columns: 1fr; } .an-pop { width: min(340px, 86vw); } .an-jobs-btn { min-width: 0; } }
  `],
})
export class AnnualSummaryComponent implements OnInit {
  readonly w = W; readonly h = H; readonly padL = PAD_L; readonly padR = PAD_R; readonly padT = PAD_T;
  readonly padB = PAD_B;
  data: Annual | null = null;
  year: number = new Date().getFullYear();
  years: number[] = [this.year];
  jobs: JobOption[] = [];
  picked = new Set<string>();
  /** Pilihan yang sedang dibuat di popup sebelum diterapkan. */
  jobQuery = '';
  jobsOpen = false;
  error = '';
  private applied = new Set<string>();
  categories: string[] = [];
  category = '';
  jobStatus = '';
  series = SERIES.map((sr) => ({ ...sr }));
  showLabels = false;
  hover = -1;

  constructor(private api: BackofficeApiService, private host: ElementRef<HTMLElement>) {}

  ngOnInit(): void { this.load(); }

  load(): void {
    this.error = '';
    this.api.annualSummary(this.year, [...this.applied], this.category ? [this.category] : [], this.jobStatus).subscribe({
      next: (data: Annual) => {
        this.data = data;
        this.year = data.year;
        this.years = data.years?.length ? data.years : [data.year];
        this.jobs = data.jobs || [];
        this.categories = data.categories || [];
        if (this.category && !this.categories.includes(this.category)) this.category = '';
        // Buang pilihan lowongan yang tidak ada di tahun ini.
        const ids = new Set(this.jobs.map((j) => j.id));
        this.applied = new Set([...this.applied].filter((id) => ids.has(id)));
        this.picked = new Set(this.applied);
      },
      error: () => (this.error = 'Rekap tahunan gagal dimuat. Coba muat ulang halaman.'),
    });
  }

  setYear(year: number): void {
    this.year = Number(year);
    this.applied = new Set();
    this.picked = new Set();
    this.load();
  }

  setCategory(value: string): void { this.category = value || ''; this.dropHiddenJobs(); this.load(); }
  setJobStatus(value: string): void { this.jobStatus = value || ''; this.dropHiddenJobs(); this.load(); }

  /** Lowongan yang sudah dipilih tapi tidak cocok dengan kategori/status dilepas dari filter. */
  private dropHiddenJobs(): void {
    const ids = new Set(this.scopedJobs.map((j) => j.id));
    this.applied = new Set([...this.applied].filter((id) => ids.has(id)));
    this.picked = new Set(this.applied);
  }

  /** Lowongan yang cocok dengan kategori dan status lowongan. */
  get scopedJobs(): JobOption[] {
    return this.jobs.filter((j) => (!this.category || (j.department || '').trim().toLowerCase() === this.category.toLowerCase())
      && (!this.jobStatus || j.status === this.jobStatus));
  }

  get filtered(): boolean { return this.applied.size > 0 || !!this.category || !!this.jobStatus; }

  get jobLabel(): string {
    if (!this.applied.size) return this.category || this.jobStatus ? `Semua lowongan (${this.scopedJobs.length})` : 'Semua lowongan';
    if (this.applied.size === 1) return this.jobs.find((j) => this.applied.has(j.id))?.title || '1 lowongan';
    return `${this.applied.size} lowongan dipilih`;
  }

  get shownJobs(): JobOption[] {
    const q = this.jobQuery.trim().toLowerCase();
    const list = this.scopedJobs;
    return q ? list.filter((j) => (j.title + ' ' + (j.department || '')).toLowerCase().includes(q)) : list;
  }

  toggle(id: string): void {
    const next = new Set(this.picked);
    if (next.has(id)) next.delete(id); else next.add(id);
    this.picked = next;
  }
  selectAll(): void { this.picked = new Set(this.shownJobs.map((j) => j.id)); }
  clearJobs(): void { this.picked = new Set(); }

  applyJobs(): void {
    this.jobsOpen = false;
    // Semua dipilih = tanpa filter.
    this.applied = this.picked.size === this.scopedJobs.length ? new Set() : new Set(this.picked);
    this.load();
  }

  @HostListener('document:mousedown', ['$event'])
  outside(event: MouseEvent): void {
    const pop = this.host.nativeElement.querySelector('.an-jobs');
    if (this.jobsOpen && pop && !pop.contains(event.target as Node)) { this.jobsOpen = false; this.picked = new Set(this.applied); }
  }

  @HostListener('document:keydown.escape')
  closePop(): void { if (this.jobsOpen) { this.jobsOpen = false; this.picked = new Set(this.applied); } }

  // --- grafik ---
  get monthly(): MonthPoint[] { return this.data?.monthly ?? []; }

  get visibleSeries() { return this.series.filter((sr) => sr.on); }
  toggleSeries(key: SeriesKey): void {
    const sr = this.series.find((x) => x.key === key);
    if (!sr) return;
    if (sr.on && this.visibleSeries.length === 1) return; // minimal satu garis
    sr.on = !sr.on;
  }
  val(m: MonthPoint, key: SeriesKey): number { return Number(m[key] ?? 0); }
  total(key: SeriesKey): number { return this.monthly.reduce((sum, m) => sum + this.val(m, key), 0); }

  private get max(): number {
    const keys = this.visibleSeries.map((sr) => sr.key);
    const top = Math.max(1, ...this.monthly.flatMap((m) => keys.map((k) => this.val(m, k))));
    const step = this.step(top);
    return Math.ceil(top / step) * step;
  }
  private step(top: number): number {
    const raw = top / 4;
    const mag = Math.pow(10, Math.floor(Math.log10(Math.max(1, raw))));
    return [1, 2, 5, 10].map((f) => f * mag).find((s) => s >= raw) || mag;
  }
  get ticks(): number[] {
    const max = this.max, step = this.step(max);
    const out: number[] = [];
    for (let t = 0; t <= max; t += step) out.push(t);
    return out;
  }
  get colW(): number { return (W - PAD_L - PAD_R - 28) / 11; }
  x(i: number): number { return PAD_L + 14 + (i * (W - PAD_L - PAD_R - 28)) / 11; }
  y(v: number): number { return PAD_T + (H - PAD_T - PAD_B) * (1 - v / this.max); }

  /** Garis halus (monotone) agar kurva tidak melewati di bawah nol atau di atas puncak. */
  line(key: SeriesKey): string {
    const pts = this.monthly.map((m, i) => [this.x(i), this.y(this.val(m, key))] as [number, number]);
    if (!pts.length) return '';
    let d = `M${pts[0][0]},${pts[0][1]}`;
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
      const cx = (x0 + x1) / 2;
      d += ` C${cx},${y0} ${cx},${y1} ${x1},${y1}`;
    }
    return d;
  }
  area(key: SeriesKey): string {
    if (!this.monthly.length) return '';
    const base = this.y(0);
    return `${this.line(key)} L${this.x(this.monthly.length - 1)},${base} L${this.x(0)},${base} Z`;
  }
  tipLeft(i: number): number {
    const pct = (this.x(i) / W) * 100;
    return Math.min(84, Math.max(16, pct));
  }

  // --- status lamaran ---
  get stageRows(): { key: string; label: string; color: string; count: number }[] {
    const totals = this.data?.stageTotals;
    if (!totals || !Object.values(totals).some((v) => v > 0)) return [];
    return STAGES.map((st) => ({ ...st, count: Number(totals[st.key] || 0) }));
  }
  pct(count: number): string {
    const all = this.stageRows.reduce((sum, r) => sum + r.count, 0);
    return all ? Math.round((count / all) * 100) + '%' : '0%';
  }
  get stageSummary(): string {
    return 'Komposisi status lamaran: ' + this.stageRows.filter((r) => r.count).map((r) => `${r.label} ${r.count}`).join(', ');
  }

  monthName(i: number): string { return MONTHS[i]; }
  monthFull(i: number): string { return ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'][i]; }
  num(v: number | null | undefined): string { return v == null ? '–' : new Intl.NumberFormat('id-ID').format(v); }
}
