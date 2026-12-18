import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { BackofficeLayoutComponent } from '../../shared/backoffice-layout.component';
import { BackofficeApiService } from '../../core/service/api/backoffice-api.service';
import { whatsappLink } from '../../shared/whatsapp';
import { FMT } from '../../shared/labels';
import { IconComponent } from '../../shared/icon.component';
import { PaginationComponent } from '../../shared/pagination.component';
import { ColumnFilterComponent } from '../../shared/column-filter.component';
import { TableFilters } from '../../shared/table-filters';
import { BackofficeOverlayDirective } from '../../shared/backoffice-overlay.directive';
import { CandidateProfileSectionsComponent } from '../../shared/candidate-profile-sections.component';
import { apiErrorMessage } from '../../core/util/api-error';

@Component({
    selector: 'app-backoffice-applications',
    imports: [CommonModule, FormsModule, RouterLink, BackofficeLayoutComponent, IconComponent, PaginationComponent, ColumnFilterComponent, BackofficeOverlayDirective, CandidateProfileSectionsComponent],
    template: `
    <app-backoffice-layout active="applications">
      <div class="bo-head">
        <div>
          <h1>Pipeline</h1>
          <p>Berisi kandidat yang ditandai <strong>potensial</strong> dari daftar pelamar di menu Lowongan (atau dimasukkan HC ke lowongan). Pindahkan tahapnya langsung dari daftar; kandidat di tahap Interview bisa langsung dijadwalkan.</p>
        </div>
      </div>
    
      <div class="chips" role="tablist" aria-label="Filter tahap">
        <button type="button" role="tab" class="btn btn-sm" [class.btn-primary]="stageFilter === ''" [class.btn-secondary]="stageFilter !== ''" [attr.aria-selected]="stageFilter === ''" (click)="setStage('')">Semua ({{ allCount }})</button>
        @for (stage of stageOptions; track stage) {
          <button type="button" role="tab" class="btn btn-sm" [class.btn-primary]="stageFilter === stage" [class.btn-secondary]="stageFilter !== stage" [attr.aria-selected]="stageFilter === stage" (click)="setStage(stage)">{{ fmt.label(stage) }} ({{ countFor(stage) }})</button>
        }
      </div>
    
      <section class="table-card responsive">
        <div class="table-meta"><span><strong>{{ total }}</strong> kandidat potensial</span>@if (loading) {
        <span>Memuat…</span>
      }</div>
      <div class="table-wrap">
        <table class="table">
          <thead><tr>
            @for (col of tf.cols; track col) {
              <th><app-column-filter [label]="col.label" [options]="tf.options(byStage, col.key)" [selected]="tf.filters[col.key] ?? null" [sort]="tf.sortFor(col.key)" (selectedChange)="tf.setFilter(col.key, $event); page = 0" (sortChange)="tf.setSort(col.key, $event)"></app-column-filter></th>
            }
            <th><span class="sr-only">Aksi</span></th>
          </tr></thead>
          <tbody>
            @for (item of visible; track item) {
              <tr>
                <td><strong>{{ item.candidateName }}</strong></td>
                <td>{{ item.jobTitle }}</td>
                <td>
                  <select class="select-inline" [ngModel]="viewStage(item)" (ngModelChange)="changeStage(item, $event)" [attr.aria-label]="'Tahap ' + item.candidateName">
                    @for (stage of stageOptions; track stage) {
                      <option [value]="stage">{{ fmt.label(stage) }}</option>
                    }
                  </select>
                </td>
                <td><span class="tag" [ngClass]="'tag-' + fmt.tone(item.status)">{{ fmt.label(item.status) }}</span></td>
                <td>{{ fmt.fullDate(item.appliedAt) }}</td>
                <td class="actions">
                  <button type="button" class="btn btn-secondary btn-sm" (click)="openProfile(item)"><app-icon name="users" [size]="15"></app-icon> Lihat profil</button>
                  <button type="button" class="btn btn-ghost btn-sm" (click)="openHistory(item)" [attr.aria-label]="'Riwayat tahap ' + item.candidateName"><app-icon name="clock" [size]="15"></app-icon> Riwayat</button>
                  @if (item.stage === 'INTERVIEW') {
                    <a routerLink="/admin/interviews" [queryParams]="{ candidateId: item.candidateId, jobId: item.jobListingId }" class="btn btn-secondary btn-sm">
                      <app-icon name="calendar" [size]="15"></app-icon> Atur interview
                    </a>
                  }
                </td>
              </tr>
            }
            @if (!visible.length && !loading) {
              <tr><td colspan="6" class="empty-cell">{{ stageFilter ? 'Tidak ada kandidat potensial di tahap ini.' : 'Belum ada kandidat potensial. Buka menu Lowongan, klik jumlah pelamar, lalu tandai pelamar sebagai potensial.' }}</td></tr>
            }
          </tbody>
        </table>
      </div>
    
      <div class="cards">
        @for (item of visible; track item) {
          <article>
            <div class="card-head">
              <div><strong>{{ item.candidateName }}</strong><small>{{ item.jobTitle }}</small></div>
              <span class="tag" [ngClass]="'tag-' + fmt.tone(item.status)">{{ fmt.label(item.status) }}</span>
            </div>
            <div class="card-meta"><div><span>Tanggal melamar</span>{{ fmt.fullDate(item.appliedAt) }}</div></div>
            <div class="card-actions">
              <button type="button" class="btn btn-secondary btn-sm" (click)="openProfile(item)">Lihat profil</button>
              <button type="button" class="btn btn-ghost btn-sm" (click)="openHistory(item)"><app-icon name="clock" [size]="15"></app-icon> Riwayat</button>
              <select class="select-inline" [ngModel]="viewStage(item)" (ngModelChange)="changeStage(item, $event)" [attr.aria-label]="'Tahap ' + item.candidateName">
                @for (stage of stageOptions; track stage) {
                  <option [value]="stage">{{ fmt.label(stage) }}</option>
                }
              </select>
              @if (item.stage === 'INTERVIEW') {
                <a routerLink="/admin/interviews" [queryParams]="{ candidateId: item.candidateId, jobId: item.jobListingId }" class="btn btn-secondary btn-sm">Atur interview</a>
              }
            </div>
          </article>
        }
        @if (!visible.length && !loading) {
          <p class="muted" style="padding: 32px 18px; text-align: center">Belum ada kandidat potensial.</p>
        }
      </div>
    
      <app-pagination [page]="page" [size]="size" [total]="total" (pageChange)="goToPage($event)" (sizeChange)="changeSize($event)"></app-pagination>
    </section>
    @if (profileItem) {
      <div class="drawer-backdrop" (click)="$event.target === $event.currentTarget && closeProfile()">
        <aside class="drawer wide" [boOverlay]="true" (overlayClose)="closeProfile()" role="dialog" aria-modal="true" aria-labelledby="pipeline-profile-title">
          <header class="drawer-head">
            <div class="candidate-sheet">
              @if (profilePhotoUrl) {
                <button type="button" class="avatar avatar-md avatar-btn" (click)="photoOpen = true" aria-label="Lihat foto kandidat">
                  <img [src]="profilePhotoUrl" alt="">
                  <span class="avatar-zoom" aria-hidden="true"><app-icon name="eye" [size]="18"></app-icon></span>
                </button>
              } @else {
                <span class="avatar avatar-md">{{ fmt.initials(profile?.fullName || profileItem.candidateName) }}</span>
              }
              <div>
                <h2 id="pipeline-profile-title">{{ profile?.fullName || profileItem.candidateName }}</h2>
                <p>{{ profileItem.jobTitle }} · {{ fmt.label(viewStage(profileItem)) }}</p>
              </div>
            </div>
            <button type="button" class="icon-btn" (click)="closeProfile()" aria-label="Tutup"><app-icon name="x"></app-icon></button>
          </header>
          @if (profile) {
            <div class="drawer-body">
              <div class="button-row">
                <button class="btn btn-secondary" (click)="api.viewCv(profile.id)" [disabled]="!profile.cvOriginalName"><app-icon name="eye" [size]="16"></app-icon> Lihat CV</button>
                <a class="btn btn-ghost" [href]="'mailto:' + profile.email"><app-icon name="mail" [size]="16"></app-icon> Email</a>
                @if (wa(profile.phone, profile.fullName); as link) {
                  <a class="btn btn-ghost btn-wa" [href]="link" target="_blank" rel="noopener"><app-icon name="whatsapp" [size]="16"></app-icon> WhatsApp</a>
                }
              </div>
              @if (appliedJobs.length) {
                <section class="drawer-section" aria-label="Lowongan kandidat">
                  <h3>Lowongan kandidat</h3>
                  <ul class="applied-list">
                    @for (a of appliedJobs; track a.id) {
                      <li>
                        <div><strong>{{ a.jobTitle }}</strong><small>{{ a.addedByHr ? 'Ditambahkan HC' : 'Melamar' }} {{ fmt.fullDate(a.appliedAt) }}</small></div>
                        <span class="tag tag-neutral">{{ fmt.label(a.status === 'WITHDRAWN' ? 'WITHDRAWN' : a.stage) }}</span>
                      </li>
                    }
                  </ul>
                </section>
              }
              <section class="drawer-section">
                <h3>Masukkan ke lowongan lain</h3>
                @if (availableJobs.length) {
                  <div class="form-grid">
                    <label class="field">Lowongan
                      <select [(ngModel)]="moveJobId">
                        <option value="">Pilih lowongan yang dibuka</option>
                        @for (job of availableJobs; track job.id) {
                          <option [value]="job.id">{{ job.title }}</option>
                        }
                      </select>
                    </label>
                    <label class="field">Tahap awal
                      <select [(ngModel)]="moveStage">
                        @for (stage of moveStages; track stage) {
                          <option [value]="stage">{{ fmt.label(stage) }}</option>
                        }
                      </select>
                    </label>
                  </div>
                  @if (moveError) {
                    <div class="alert alert-error" role="alert"><app-icon name="alert"></app-icon><span>{{ moveError }}</span></div>
                  }
                  @if (moveSuccess) {
                    <div class="alert alert-success" role="status"><app-icon name="check"></app-icon><span>{{ moveSuccess }}</span></div>
                  }
                  <div class="button-row">
                    <button type="button" class="btn btn-primary" (click)="moveToJob()" [disabled]="moving">{{ moving ? 'Menyimpan…' : 'Masukkan ke lowongan' }}</button>
                  </div>
                } @else {
                  <p class="muted" style="font-size: 14px">Tidak ada lowongan dibuka lain yang bisa dipilih untuk kandidat ini.</p>
                }
              </section>
              <app-candidate-profile-sections [selected]="profile"></app-candidate-profile-sections>
            </div>
          } @else {
            <div class="full-loading">Memuat profil kandidat…</div>
          }
        </aside>
      </div>
      @if (photoOpen && profilePhotoUrl) {
        <div class="modal-backdrop photo-lightbox" (click)="photoOpen = false" role="dialog" aria-modal="true" aria-label="Foto kandidat">
          <img [src]="profilePhotoUrl" [alt]="'Foto ' + (profile?.fullName || profileItem.candidateName)" (click)="$event.stopPropagation()">
          <button type="button" class="icon-btn photo-lightbox-close" (click)="photoOpen = false" aria-label="Tutup"><app-icon name="x"></app-icon></button>
        </div>
      }
    }
    @if (historyItem) {
      <div class="modal-backdrop" (click)="closeHistory()">
        <section class="modal" role="dialog" aria-modal="true" aria-labelledby="history-title" (click)="$event.stopPropagation()" style="max-width: 520px">
          <header class="drawer-head">
            <div><h2 id="history-title">Riwayat tahap</h2><p>{{ historyItem.candidateName }} · {{ historyItem.jobTitle }}</p></div>
            <button type="button" class="icon-btn" (click)="closeHistory()" aria-label="Tutup"><app-icon name="x"></app-icon></button>
          </header>
          <div class="modal-body">
            @if (historyLoading) {
              <p class="muted">Memuat riwayat…</p>
            }
            @if (historyError) {
              <div class="alert alert-error" role="alert"><app-icon name="alert"></app-icon><span>{{ historyError }}</span></div>
            }
            @if (!historyLoading && history.length) {
              <ol class="history-list">
                @for (entry of history; track entry; let last = $last) {
                  <li [class.current]="last">
                    <span class="history-dot" aria-hidden="true"></span>
                    <div>
                      <strong>{{ stageText(entry) }}</strong>
                      <span class="muted"> · {{ eventLabel(entry.eventType) }}</span>
                      <small class="muted" style="display: block">{{ fmt.fullDate(entry.changedAt) }} · {{ fmt.time(entry.changedAt) }}</small>
                      @if (entry.notes) {
                        <p style="margin: 4px 0 0; font-size: 14px">{{ entry.notes }}</p>
                      }
                    </div>
                  </li>
                }
              </ol>
            }
          </div>
          <footer class="modal-foot"><button class="btn btn-secondary" (click)="closeHistory()">Tutup</button></footer>
        </section>
      </div>
    }
    </app-backoffice-layout>
    `
})
export class BackofficeApplicationsComponent implements OnInit, OnDestroy {
  readonly fmt = FMT;
  /** Semua lamaran (maks. 500 terbaru) dimuat sekali; filter kolom dan paginasi berjalan di klien. */
  all: any[] = [];
  loading = false;
  stageFilter = '';

  page = 0;
  size = 10;
  /** Tahap akhir "tidak lanjut" dipisah: Ditolak (REJECTED) dan Mengundurkan Diri (status WITHDRAWN). */
  stageOptions = ['NEW_CANDIDATE','SCREENING','ASSESSMENT','INTERVIEW','OFFER','HIRED','REJECTED','WITHDRAWN'];

  viewStage(item: any): string {
    return item.status === 'WITHDRAWN' ? 'WITHDRAWN' : item.stage;
  }

  historyItem: any = null;
  history: any[] = [];
  historyLoading = false;
  historyError = '';

  openHistory(item: any): void {
    this.historyItem = item;
    this.history = [];
    this.historyError = '';
    this.historyLoading = true;
    this.api.applicationHistory(item.id).subscribe({
      next: (list) => { this.history = list || []; this.historyLoading = false; },
      error: () => { this.historyError = 'Riwayat belum bisa dimuat. Coba lagi.'; this.historyLoading = false; },
    });
  }

  closeHistory(): void {
    this.historyItem = null;
  }

  eventLabel(type: string): string {
    return ({ APPLIED: 'Melamar', STAGE_CHANGED: 'Pindah tahap', WITHDRAWN: 'Mengundurkan diri', CURRENT_STATUS: 'Kondisi saat ini' } as Record<string, string>)[type] || type;
  }

  /** Nama tahap pada riwayat; "tidak lanjut" dibedakan oleh statusnya. */
  stageText(entry: any): string {
    return FMT.label(entry.status === 'WITHDRAWN' ? 'WITHDRAWN' : entry.stage);
  }

  readonly tf = new TableFilters<any>([
    { key: 'kandidat', label: 'Kandidat', value: (r) => r.candidateName || '' },
    { key: 'lowongan', label: 'Lowongan', value: (r) => r.jobTitle || '' },
    { key: 'tahap', label: 'Tahap', value: (r) => FMT.label(r.status === 'WITHDRAWN' ? 'WITHDRAWN' : r.stage) },
    { key: 'status', label: 'Status', value: (r) => FMT.label(r.status) },
    { key: 'tanggal', label: 'Tanggal melamar', value: (r) => FMT.fullDate(r.appliedAt), sortValue: (r) => String(r.appliedAt) },
  ]);

  get byStage(): any[] {
    return this.stageFilter ? this.all.filter((r) => this.viewStage(r) === this.stageFilter) : this.all;
  }

  get filtered(): any[] {
    return this.tf.apply(this.byStage);
  }

  get total(): number {
    return this.filtered.length;
  }

  get visible(): any[] {
    const rows = this.filtered;
    const lastPage = Math.max(0, Math.ceil(rows.length / this.size) - 1);
    if (this.page > lastPage) this.page = lastPage;
    return rows.slice(this.page * this.size, (this.page + 1) * this.size);
  }

  get allCount(): number {
    return this.all.length;
  }

  countFor(stage: string): number {
    return this.all.filter((r) => this.viewStage(r) === stage).length;
  }

  constructor(public api: BackofficeApiService) {}

  // --- Profil kandidat + masukkan ke lowongan ---
  profileItem: any = null;
  profile: any = null;
  profilePhotoUrl = '';
  photoOpen = false;
  readonly wa = (phone: string, name?: string) => whatsappLink(phone, name ? `Halo ${name}, ` : undefined);
  appliedJobs: any[] = [];
  openJobs: any[] = [];
  moveJobId = '';
  moveStage = 'SCREENING';
  readonly moveStages = ['NEW_CANDIDATE', 'SCREENING', 'ASSESSMENT', 'INTERVIEW', 'OFFER'];
  moving = false;
  moveError = '';
  moveSuccess = '';

  get availableJobs(): any[] {
    const taken = new Set(this.appliedJobs.map((a) => a.jobListingId));
    return this.openJobs.filter((job) => !taken.has(job.id));
  }

  openProfile(item: any): void {
    this.profileItem = item;
    this.profile = null;
    this.appliedJobs = [];
    this.moveJobId = '';
    this.moveStage = 'SCREENING';
    this.moveError = '';
    this.moveSuccess = '';
    this.api.candidateDetail(item.candidateId).subscribe({ next: (detail) => this.profile = detail, error: () => this.closeProfile() });
    this.clearPhoto();
    const candidateId = item.candidateId;
    this.api.candidatePicture(candidateId).subscribe({
      next: (blob) => { if (blob?.size && this.profileItem?.candidateId === candidateId) this.profilePhotoUrl = URL.createObjectURL(blob); },
      error: () => {},
    });
    this.loadAppliedJobs(item.candidateId);
    if (!this.openJobs.length) {
      this.api.jobListings('', 0, 200).subscribe({ next: (result) => this.openJobs = (result?.content || []).filter((job: any) => job.status === 'PUBLISHED') });
    }
  }

  private loadAppliedJobs(candidateId: string): void {
    this.api.candidateApplications(candidateId).subscribe({ next: (list) => this.appliedJobs = list || [] });
  }

  closeProfile(): void {
    this.profileItem = null;
    this.profile = null;
    this.clearPhoto();
  }

  private clearPhoto(): void {
    if (this.profilePhotoUrl) URL.revokeObjectURL(this.profilePhotoUrl);
    this.profilePhotoUrl = '';
    this.photoOpen = false;
  }

  ngOnDestroy(): void { this.clearPhoto(); }

  moveToJob(): void {
    if (!this.profile?.id || !this.moveJobId) { this.moveError = 'Pilih lowongan terlebih dahulu.'; return; }
    this.moving = true;
    this.moveError = '';
    this.moveSuccess = '';
    const title = this.openJobs.find((j) => j.id === this.moveJobId)?.title || 'lowongan';
    this.api.moveCandidateToJobListing(this.profile.id, this.moveJobId, this.moveStage).subscribe({
      next: () => {
        this.moving = false;
        this.moveSuccess = `Kandidat dimasukkan ke ${title}.`;
        this.moveJobId = '';
        this.loadAppliedJobs(this.profile.id);
        this.load();
      },
      error: (error) => {
        this.moving = false;
        this.moveError = apiErrorMessage(error, 'Kandidat belum berhasil dimasukkan ke lowongan. Coba lagi.');
      },
    });
  }

  ngOnInit(): void {
    this.load();
  }

  setStage(stage: string): void {
    this.stageFilter = stage;
    this.tf.clear();
    this.page = 0;
  }

  goToPage(page: number): void {
    this.page = page;
  }

  changeSize(size: number): void {
    this.size = size;
    this.page = 0;
  }

  load(): void {
    this.loading = true;
    this.api.applications(0, 500, '').subscribe({
      next: (result) => {
        // Pipeline hanya berisi kandidat potensial (ditandai dari daftar pelamar) atau yang dimasukkan HC ke lowongan.
        this.all = (result?.content || []).filter((a: any) => a.potential || a.addedByHr);
        this.loading = false;
      },
      error: () => this.loading = false,
    });
  }

  changeStage(item: any, stage: string): void {
    const withdrawn = stage === 'WITHDRAWN';
    this.api.updateApplicationStage(item.id, withdrawn ? 'REJECTED' : stage, withdrawn ? 'WITHDRAWN' : null).subscribe({
      next: (updated) => {
        item.stage = updated.stage;
        item.status = updated.status;
        this.load();
      },
    });
  }

  label(value: string): string {
    return String(value || '').toLowerCase().replaceAll('_',' ').replace(/\b\w/g,(c) => c.toUpperCase());
  }
}
