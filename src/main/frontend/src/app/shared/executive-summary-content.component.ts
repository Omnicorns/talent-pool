import { Component, OnInit } from '@angular/core';
import { BackofficeApiService } from '../core/service/api/backoffice-api.service';
import { FMT } from './labels';
import { AnnualSummaryComponent } from './annual-summary.component';

type DemoKey = 'education' | 'area' | 'age' | 'gender' | 'university';
interface PotentialCandidate { fullName: string; position: string | null; inProcess: boolean; }


/**
 * Isi ringkasan rekrutmen (kartu angka, demografi kandidat, interview, status review, kandidat potensial).
 * Dipakai bersama oleh dashboard recruiter dan halaman ringkasan pimpinan agar tampilannya identik.
 */
@Component({
  selector: 'app-executive-summary-content',
  imports: [AnnualSummaryComponent],
  template: `

    @if (error) {
      <p class="es-error" role="alert">{{ error }}</p>
    }

    <app-annual-summary></app-annual-summary>

    <h2 class="es-section-title">Kondisi saat ini</h2>
    <section class="es-cards" aria-label="Angka utama">
      <div class="es-card"><span>Total Kandidat<br>di Talent Pool</span><strong>{{ num(data?.totalCandidates) }}</strong></div>
      <div class="es-card"><span>Total Kandidat<br>Masuk Proses Rekrutmen</span><strong>{{ num(data?.candidatesInRecruitment) }}</strong></div>
      <div class="es-card"><span>Total Kandidat<br>di Tahap Interview</span><strong>{{ num(data?.candidatesInInterview) }}</strong></div>
      <div class="es-card"><span>Total Kandidat<br>Diterima</span><strong>{{ num(data?.candidatesHired) }}</strong></div>
    </section>

    <div class="es-grid">
      <section class="es-panel es-wide">
        <div class="dm-head">
          <div>
            <h2>Demografi Kandidat</h2>
            <p class="es-sub">Sebaran {{ num(demo?.total) }} kandidat di Talent Pool</p>
          </div>
        </div>
        <div class="dm-tabs" role="tablist" aria-label="Jenis demografi">
          @for (t of demoTabs; track t.key) {
            <button type="button" role="tab" [attr.aria-selected]="demoTab === t.key" [class.on]="demoTab === t.key" (click)="demoTab = t.key">{{ t.label }}</button>
          }
        </div>
        @if (demoError) {
          <p class="es-empty">{{ demoError }}</p>
        } @else if (!demo) {
          <p class="es-empty">Memuat…</p>
        } @else if (!demoRows.length || !demoMax) {
          <p class="es-empty">Belum ada data.</p>
        } @else {
          @if (demoTab === 'gender') {
            <div class="dm-split" role="img" [attr.aria-label]="demoSummary">
              @for (r of demoRows; track r.label) {
                @if (r.count) { <span [style.flex-grow]="r.count" [style.background]="genderColor(r.label)"></span> }
              }
            </div>
          }
          <ul class="dm-bars" [attr.aria-label]="demoSummary">
            @for (r of demoRows; track r.label) {
              <li [class.muted-row]="r.label === 'Tidak diisi' || r.label === 'Lainnya'">
                <span class="dm-label" [title]="r.label">{{ r.label }}</span>
                <span class="dm-track"><span class="dm-fill" [style.width.%]="(r.count / demoMax) * 100" [style.background]="demoTab === 'gender' ? genderColor(r.label) : null"></span></span>
                <b>{{ num(r.count) }}</b>
                <small>{{ demoPct(r.count) }}</small>
              </li>
            }
          </ul>
          @if (demoTab === 'university') { <p class="dm-note">Dari pendidikan terakhir jenjang D1 ke atas; 10 teratas.</p> }
          @if (demoTab === 'education') { <p class="dm-note">Jenjang pendidikan formal tertinggi tiap kandidat.</p> }
          @if (demoTab === 'area') { <p class="dm-note">Kota/kabupaten sesuai alamat KTP; 8 teratas.</p> }
        }
      </section>

      <section class="es-panel">
        <h2>Interview Terdekat</h2>
        <p class="es-sub">Jadwal interview berikutnya</p>
        @if (interviews.length) {
          <ul class="es-list">
            @for (item of interviews; track item) {
              <li>
                <div>
                  <strong>{{ item.candidateName }}</strong>
                  <small>{{ item.jobTitle || 'Talent Pool' }} · {{ item.interviewer }}</small>
                </div>
                <div class="es-when">
                  <strong>{{ fmt.fullDate(item.scheduledAt) }}</strong>
                  <small>{{ fmt.time(item.scheduledAt) }}</small>
                </div>
              </li>
            }
          </ul>
        } @else {
          <p class="es-empty">Tidak ada interview terjadwal.</p>
        }
      </section>

      <section class="es-panel">
        <h2>Status Kandidat</h2>
        <p class="es-sub">Sebaran kandidat berdasarkan status review</p>
        <div class="es-donut-wrap">
          <div class="es-donut" [style.background]="donutBackground" role="img"
            [attr.aria-label]="'Sudah di review ' + reviewed + ' dari ' + total + ' kandidat'">
            <div><strong>{{ num(total) }}</strong><small>Kandidat</small></div>
          </div>
          <ul class="es-legend">
            <li><i class="dot done"></i><span>Sudah di Review</span><strong>{{ num(reviewed) }}</strong><em>{{ percent(reviewed) }}%</em></li>
            <li><i class="dot todo"></i><span>Belum di Review</span><strong>{{ num(unreviewed) }}</strong><em>{{ percent(unreviewed) }}%</em></li>
          </ul>
        </div>
      </section>

      <section class="es-panel es-wide">
        <h2>Kandidat Potential</h2>
        <p class="es-sub">Kandidat dengan potensi tinggi untuk diproyeksikan</p>
        @if (potential.length) {
          <table class="es-table">
            <thead><tr><th>No</th><th>Nama Kandidat</th><th>Posisi</th><th>Status</th></tr></thead>
            <tbody>
              @for (c of potential; track c.fullName; let i = $index) {
                <tr>
                  <td>{{ i + 1 }}</td>
                  <td>{{ c.fullName }}</td>
                  <td>{{ c.position || '-' }}</td>
                  <td><span class="es-tag" [class.busy]="c.inProcess">{{ c.inProcess ? 'Dalam proses' : 'Tersedia' }}</span></td>
                </tr>
              }
            </tbody>
          </table>
        } @else {
          <p class="es-empty">Belum ada kandidat potensial.</p>
        }
      </section>
    </div>
  `,
  styles: [`
    :host { display: block; }

    .es-section-title { font-size: 16px; margin: 4px 0 10px; color: #5b524e; }
    .es-error { background: #fdecec; color: #8a1118; border-radius: 10px; padding: 10px 14px; }
    .es-cards { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 16px; }
    .es-card { background: #fff; border-radius: 16px; padding: 18px 20px; box-shadow: 0 1px 4px rgba(0,0,0,.06); display: flex; flex-direction: column; gap: 6px; }
    .es-card span { font-size: 14px; color: #5b524e; line-height: 1.35; }
    .es-card strong { font-size: 36px; line-height: 1.1; }
    .es-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; }
    .es-panel { background: #fff; border-radius: 16px; padding: 20px; box-shadow: 0 1px 4px rgba(0,0,0,.06); min-width: 0; }
    .es-panel h2 { margin: 0; font-size: 18px; }
    .es-sub { margin: 2px 0 16px; font-size: 13px; color: #6f6561; }
    .dm-tabs { display: flex; gap: 4px; flex-wrap: wrap; background: #f5f3f1; padding: 4px; border-radius: 12px; margin-bottom: 16px; width: fit-content; max-width: 100%; }
    .dm-tabs button { border: 0; background: none; padding: 7px 14px; border-radius: 9px; font: inherit; font-size: 13.5px; color: #5b524e; cursor: pointer; }
    .dm-tabs button.on { background: #fff; color: #1f1b18; font-weight: 650; box-shadow: 0 1px 3px rgba(0,0,0,.08); }
    .dm-tabs button:focus-visible { outline: 2px solid #b91c24; outline-offset: 1px; }
    .dm-bars { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
    .dm-bars li { display: grid; grid-template-columns: minmax(90px, 180px) 1fr 40px 42px; align-items: center; gap: 12px; font-size: 14px; }
    .dm-label { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: #1f1b18; }
    .dm-track { height: 12px; background: #f5f3f1; border-radius: 999px; overflow: hidden; }
    .dm-fill { display: block; height: 100%; background: #b91c24; border-radius: 999px; min-width: 2px; transition: width .3s ease; }
    .dm-bars b { text-align: right; font-variant-numeric: tabular-nums; }
    .dm-bars small { text-align: right; color: #8a807b; font-size: 12px; }
    .dm-bars .muted-row .dm-label, .dm-bars .muted-row b { color: #8a807b; font-weight: 400; }
    .dm-bars .muted-row .dm-fill { background: #d6d3d1; }
    .dm-split { display: flex; height: 16px; gap: 2px; border-radius: 999px; overflow: hidden; margin-bottom: 14px; }
    .dm-note { margin: 12px 0 0; font-size: 12px; color: #8a807b; }
    @media (prefers-reduced-motion: reduce) { .dm-fill { transition: none; } }
    @media (max-width: 480px) { .dm-bars li { grid-template-columns: minmax(70px, 110px) 1fr 32px 38px; gap: 8px; } }
    .es-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
    .es-list li { display: flex; justify-content: space-between; gap: 12px; }
    .es-list small { display: block; color: #6f6561; }
    .es-when { text-align: right; flex: none; }
    .es-donut-wrap { display: flex; align-items: center; gap: 28px; flex-wrap: wrap; }
    .es-donut { width: 150px; height: 150px; border-radius: 50%; display: grid; place-items: center; flex: none; }
    .es-donut > div { width: 98px; height: 98px; border-radius: 50%; background: #fff; display: flex; flex-direction: column; align-items: center; justify-content: center; }
    .es-donut strong { font-size: 22px; line-height: 1.1; }
    .es-donut small { color: #6f6561; font-size: 12px; }
    .es-legend { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 14px; flex: 1; min-width: 200px; }
    .es-legend li { display: flex; align-items: center; gap: 10px; }
    .es-legend span { flex: 1; }
    .es-legend em { font-style: normal; background: #fbe4e5; color: #8a1118; border-radius: 999px; padding: 2px 10px; font-size: 12px; min-width: 48px; text-align: center; }
    .dot { width: 10px; height: 10px; border-radius: 50%; display: inline-block; }
    .dot.done { background: #b91c24; }
    .dot.todo { background: #f1b6b9; }
    .es-empty { text-align: center; color: #6f6561; padding: 40px 0; font-weight: 600; }
    .es-table { width: 100%; border-collapse: collapse; font-size: 14px; }
    .es-table th { text-align: left; background: #f4efed; padding: 8px 10px; font-size: 12px; }
    .es-table td { padding: 10px; border-bottom: 1px solid #f0eae7; }
    .es-tag { background: #e3f4e8; color: #17703a; border-radius: 999px; padding: 2px 10px; font-size: 12px; }
    .es-tag.busy { background: #fff1d6; color: #8a5a00; }
    @media (max-width: 900px) {
      .es-cards { grid-template-columns: repeat(2, 1fr); }
      .es-grid { grid-template-columns: 1fr; }
    }
    @media (max-width: 480px) { .es-cards { grid-template-columns: 1fr; } }
  `],
})
export class ExecutiveSummaryContentComponent implements OnInit {
  readonly fmt = FMT;
  data: any = null;
  error = '';

  constructor(private api: BackofficeApiService) {}

  demo: any = null;
  demoError = '';
  demoTab: DemoKey = 'education';
  readonly demoTabs: { key: DemoKey; label: string }[] = [
    { key: 'education', label: 'Pendidikan' },
    { key: 'area', label: 'Area' },
    { key: 'age', label: 'Usia' },
    { key: 'gender', label: 'Gender' },
    { key: 'university', label: 'Universitas' },
  ];

  ngOnInit(): void {
    this.api.executiveSummary().subscribe({
      next: (data) => (this.data = data),
      error: () => (this.error = 'Gagal memuat ringkasan. Coba muat ulang halaman.'),
    });
    this.api.demographics().subscribe({
      next: (data) => (this.demo = data),
      error: () => (this.demoError = 'Demografi gagal dimuat.'),
    });
  }

  get demoRows(): { label: string; count: number }[] { return this.demo?.[this.demoTab] ?? []; }
  get demoMax(): number { return Math.max(0, ...this.demoRows.map((r) => r.count)); }
  demoPct(count: number): string {
    const total = this.demoRows.reduce((sum, r) => sum + r.count, 0);
    return total ? Math.round((count / total) * 100) + '%' : '0%';
  }
  get demoSummary(): string {
    const tab = this.demoTabs.find((t) => t.key === this.demoTab)?.label;
    return `${tab}: ` + this.demoRows.map((r) => `${r.label} ${r.count}`).join(', ');
  }
  genderColor(label: string): string {
    return label === 'Laki-laki' ? '#1d5fa8' : label === 'Perempuan' ? '#b91c24' : '#d6d3d1';
  }

  get total(): number { return this.data?.totalCandidates ?? 0; }
  get reviewed(): number { return this.data?.reviewedCandidates ?? 0; }
  get unreviewed(): number { return this.data?.unreviewedCandidates ?? 0; }

  percent(value: number): number {
    return this.total ? Math.round((value / this.total) * 100) : 0;
  }

  get donutBackground(): string {
    if (!this.total) return '#f1e6e4';
    const deg = (this.reviewed / this.total) * 360;
    return `conic-gradient(#b91c24 0deg ${deg}deg, #f1b6b9 ${deg}deg 360deg)`;
  }

  get interviews(): any[] { return this.data?.upcomingInterviews ?? []; }
  get potential(): PotentialCandidate[] { return this.data?.potentialCandidates ?? []; }

  num(value: number | null | undefined): string {
    return value == null ? '–' : new Intl.NumberFormat('id-ID').format(value);
  }
}
