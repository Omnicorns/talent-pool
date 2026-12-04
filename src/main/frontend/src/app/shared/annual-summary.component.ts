import { Component, ElementRef, HostListener, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BackofficeApiService } from '../core/service/api/backoffice-api.service';
import { IconComponent } from './icon.component';

interface JobOption { id: string; title: string; department: string | null; status: string; openings: number; }
interface MonthPoint { month: string; candidates: number; applications: number; }
interface Annual {
  year: number; years: number[]; jobs: JobOption[];
  talentPoolCandidates: number; openJobs: number; openPositions: number;
  applicants: number; applications: number; hired: number; monthly: MonthPoint[];
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const W = 760, H = 240, PAD_L = 36, PAD_R = 12, PAD_T = 16, PAD_B = 28;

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
                @if (!shownJobs.length) { <li class="an-none">Tidak ada lowongan di tahun ini.</li> }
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
      <div class="an-card"><span>Lowongan<br>dibuka</span><strong>{{ num(data?.openJobs) }}</strong><small>{{ filtered ? 'Sesuai filter lowongan' : 'Semua lowongan ' + year }}</small></div>
      <div class="an-card"><span>Total posisi<br>dibutuhkan</span><strong>{{ num(data?.openPositions) }}</strong><small>Jumlah kebutuhan orang</small></div>
      <div class="an-card"><span>Kandidat<br>melamar</span><strong>{{ num(data?.applicants) }}</strong><small>{{ num(data?.applications) }} lamaran · {{ num(data?.hired) }} diterima</small></div>
    </div>

    <div class="an-chart-wrap">
      <div class="an-legend">
        <span><i class="l1"></i>Kandidat bergabung ke Talent Pool</span>
        <span><i class="l2"></i>Lamaran masuk</span>
      </div>
      <svg [attr.viewBox]="'0 0 ' + w + ' ' + h" class="an-chart" role="img"
        [attr.aria-label]="'Grafik per bulan tahun ' + year + ': kandidat talent pool dan lamaran'">
        @for (t of ticks; track t) {
          <line [attr.x1]="padL" [attr.x2]="w - padR" [attr.y1]="y(t)" [attr.y2]="y(t)" class="grid"></line>
          <text [attr.x]="padL - 8" [attr.y]="y(t) + 4" text-anchor="end" class="axis">{{ t }}</text>
        }
        @for (m of monthly; track m.month; let i = $index) {
          <text [attr.x]="x(i)" [attr.y]="h - 8" text-anchor="middle" class="axis">{{ monthName(i) }}</text>
        }
        <polyline [attr.points]="points('candidates')" class="s1"></polyline>
        <polyline [attr.points]="points('applications')" class="s2"></polyline>
        @for (m of monthly; track m.month; let i = $index) {
          <g>
            <title>{{ monthName(i) }} {{ year }}: {{ m.candidates }} kandidat, {{ m.applications }} lamaran</title>
            <rect [attr.x]="x(i) - 14" [attr.y]="padT" width="28" [attr.height]="h - padT - padB" class="hit"></rect>
            <circle [attr.cx]="x(i)" [attr.cy]="y(m.candidates)" r="3.5" class="d1"></circle>
            <circle [attr.cx]="x(i)" [attr.cy]="y(m.applications)" r="3.5" class="d2"></circle>
          </g>
        }
      </svg>
      <table class="sr-only">
        <caption>Data grafik per bulan {{ year }}</caption>
        <tr><th>Bulan</th><th>Kandidat Talent Pool</th><th>Lamaran</th></tr>
        @for (m of monthly; track m.month; let i = $index) { <tr><td>{{ monthName(i) }}</td><td>{{ m.candidates }}</td><td>{{ m.applications }}</td></tr> }
      </table>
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
    .an-legend { display: flex; gap: 18px; flex-wrap: wrap; font-size: 13px; color: #5b524e; margin-bottom: 6px; }
    .an-legend i { display: inline-block; width: 14px; height: 3px; border-radius: 2px; margin-right: 6px; vertical-align: middle; }
    .an-legend .l1, .an-chart .d1 { background: #b91c24; fill: #b91c24; }
    .an-legend .l2, .an-chart .d2 { background: #1d5fa8; fill: #1d5fa8; }
    .an-chart { width: 100%; height: auto; display: block; }
    .an-chart .grid { stroke: #f0eae7; }
    .an-chart .axis { font-size: 11px; fill: #8a807b; }
    .an-chart polyline { fill: none; stroke-width: 2.5; stroke-linejoin: round; stroke-linecap: round; }
    .an-chart .s1 { stroke: #b91c24; }
    .an-chart .s2 { stroke: #1d5fa8; stroke-dasharray: 6 4; }
    .an-chart .hit { fill: transparent; }
    .an-chart g:hover .hit { fill: rgba(31,27,24,.04); }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
    @media (max-width: 900px) { .an-cards { grid-template-columns: repeat(2, 1fr); } }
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

  constructor(private api: BackofficeApiService, private host: ElementRef<HTMLElement>) {}

  ngOnInit(): void { this.load(); }

  load(): void {
    this.error = '';
    this.api.annualSummary(this.year, [...this.applied]).subscribe({
      next: (data: Annual) => {
        this.data = data;
        this.year = data.year;
        this.years = data.years?.length ? data.years : [data.year];
        this.jobs = data.jobs || [];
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

  get filtered(): boolean { return this.applied.size > 0; }

  get jobLabel(): string {
    if (!this.applied.size) return 'Semua lowongan';
    if (this.applied.size === 1) return this.jobs.find((j) => this.applied.has(j.id))?.title || '1 lowongan';
    return `${this.applied.size} lowongan dipilih`;
  }

  get shownJobs(): JobOption[] {
    const q = this.jobQuery.trim().toLowerCase();
    return q ? this.jobs.filter((j) => (j.title + ' ' + (j.department || '')).toLowerCase().includes(q)) : this.jobs;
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
    this.applied = this.picked.size === this.jobs.length ? new Set() : new Set(this.picked);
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

  private get max(): number {
    const top = Math.max(1, ...this.monthly.flatMap((m) => [m.candidates, m.applications]));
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
  x(i: number): number { return PAD_L + 14 + (i * (W - PAD_L - PAD_R - 28)) / 11; }
  y(v: number): number { return PAD_T + (H - PAD_T - PAD_B) * (1 - v / this.max); }
  points(key: 'candidates' | 'applications'): string {
    return this.monthly.map((m, i) => `${this.x(i)},${this.y(m[key])}`).join(' ');
  }
  monthName(i: number): string { return MONTHS[i]; }
  num(v: number | null | undefined): string { return v == null ? '–' : new Intl.NumberFormat('id-ID').format(v); }
}
