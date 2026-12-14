import { Component, OnInit } from '@angular/core';
import { BackofficeApiService } from '../core/service/api/backoffice-api.service';
import { FMT } from './labels';
import { AnnualSummaryComponent } from './annual-summary.component';
import { DemographicsPanelComponent } from './demographics-panel.component';

interface PotentialCandidate { fullName: string; position: string | null; inProcess: boolean; }


/**
 * Isi ringkasan rekrutmen (kartu angka, demografi kandidat, interview, kandidat potensial).
 * Dipakai bersama oleh dashboard recruiter dan halaman ringkasan pimpinan agar tampilannya identik.
 */
@Component({
  selector: 'app-executive-summary-content',
  imports: [AnnualSummaryComponent, DemographicsPanelComponent],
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
      <app-demographics-panel class="es-full"></app-demographics-panel>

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
    .es-full { grid-column: 1 / -1; }
    .es-sub { margin: 2px 0 16px; font-size: 13px; color: #6f6561; }
    .es-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
    .es-list li { display: flex; justify-content: space-between; gap: 12px; }
    .es-list small { display: block; color: #6f6561; }
    .es-when { text-align: right; flex: none; }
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

  ngOnInit(): void {
    this.api.executiveSummary().subscribe({
      next: (data) => (this.data = data),
      error: () => (this.error = 'Gagal memuat ringkasan. Coba muat ulang halaman.'),
    });
  }

  get interviews(): any[] { return this.data?.upcomingInterviews ?? []; }
  get potential(): PotentialCandidate[] { return this.data?.potentialCandidates ?? []; }

  num(value: number | null | undefined): string {
    return value == null ? '–' : new Intl.NumberFormat('id-ID').format(value);
  }
}
