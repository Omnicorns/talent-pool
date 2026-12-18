import { Component, OnInit } from '@angular/core';

import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { PublicJobService } from '../../core/service/api/public-job.service';
import { TalentAuthService } from '../../core/service/api/talent-auth.service';
import { JobListing } from '../../core/models/talent.models';
import { IconComponent } from '../../shared/icon.component';
import { FMT } from '../../shared/labels';
import { apiErrorMessage } from '../../core/util/api-error';

@Component({
    selector: 'app-open-positions',
    imports: [RouterLink, FormsModule, IconComponent],
    template: `
    <div class="section-head split">
      <div>
        <span class="eyebrow-red">Karier</span>
        <h2 id="positions-title">Open Positions</h2>
        <p>Temukan posisi yang sesuai dengan pengalaman dan minat Anda.</p>
      </div>
      @if (!loading && !error && jobs.length) {
        <span class="count-pill">{{ jobs.length }} posisi dibuka</span>
      }
    </div>
    
    @if (loading) {
      <p class="muted" role="status">Memuat lowongan…</p>
    }
    
    @if (error) {
      <div class="alert alert-error" role="alert">
        <app-icon name="alert"></app-icon>
        <div><strong>Lowongan belum bisa dimuat</strong><p>{{ error }}</p></div>
        <button type="button" class="btn btn-secondary btn-sm alert-dismiss" (click)="loadJobs()">Coba lagi</button>
      </div>
    }
    
    @if (!loading && !error) {
      @if (jobs.length) {
        <form class="pos-filters" role="search" aria-label="Cari lowongan" (submit)="$event.preventDefault()">
          <label class="pos-search">
            <app-icon name="search" [size]="18"></app-icon>
            <input type="search" class="pos-q" [(ngModel)]="query" name="q" placeholder="Cari nama posisi" aria-label="Cari nama posisi">
          </label>
          <select [(ngModel)]="category" name="category" aria-label="Kategori">
            <option value="">Semua kategori</option>
            @for (item of categories; track item) { <option [value]="item">{{ item }}</option> }
          </select>
          <select [(ngModel)]="contractType" name="contractType" aria-label="Tipe kontrak">
            <option value="">Semua tipe kontrak</option>
            @for (item of contractTypes; track item) { <option [value]="item">{{ fmt.label(item) }}</option> }
          </select>
          <select [(ngModel)]="location" name="location" aria-label="Lokasi">
            <option value="">Semua lokasi</option>
            @for (item of locations; track item) { <option [value]="item">{{ item }}</option> }
          </select>
          <label class="pos-disability">
            <input type="checkbox" [(ngModel)]="disabilityOnly" name="disabilityOnly">
            <app-icon name="accessible" [size]="16"></app-icon> Terbuka bagi Penyandang Disabilitas
          </label>
          <button type="button" class="btn btn-secondary pos-reset" [disabled]="!filtering" (click)="resetFilters()">Reset</button>
        </form>
        @if (filtering) {
          <p class="pos-result" role="status">Menampilkan {{ filteredJobs.length }} dari {{ jobs.length }} lowongan</p>
        }
      }
      @if (jobs.length && !filteredJobs.length) {
        <div class="empty empty-jobs"><span class="empty-icon"><app-icon name="search" [size]="24"></app-icon></span><strong>Tidak ada lowongan yang cocok</strong>Coba kata kunci lain atau ubah filter pencarian.<button type="button" class="btn btn-secondary btn-sm" (click)="resetFilters()">Reset filter</button></div>
      }
      @if (filteredJobs.length) {
        <div class="pos-grid">
          @for (job of filteredJobs; track job.id) {
            <a class="pos-card" [routerLink]="['/jobs', job.id]">
              <div class="pos-top">
                <span class="pos-dept">{{ job.department || 'Sarinah' }}</span>
                <h3>{{ job.title }}</h3>
              </div>
              <div class="pos-tags">
                <span><app-icon name="pin" [size]="15"></app-icon>{{ job.location || 'Jakarta' }}</span>
                @if (job.employmentType) {
                  <span><app-icon name="briefcase" [size]="15"></app-icon>{{ fmt.label(job.employmentType) }}</span>
                }
                @if (job.disabilityFriendly) {
                  <span class="tag-disability"><app-icon name="accessible" [size]="15"></app-icon>Terbuka bagi Penyandang Disabilitas</span>
                }
              </div>
              <div class="pos-foot">
                <span><app-icon name="calendar" [size]="15"></app-icon>{{ job.applicationDeadline ? 'Hingga ' + fmt.fullDate(job.applicationDeadline) : 'Tanpa batas lamaran' }}</span>
                <span class="pos-go">Lihat detail <app-icon name="arrow-up-right" [size]="15"></app-icon></span>
              </div>
            </a>
          }
        </div>
      }
      @if (!jobs.length) {
        <div class="empty empty-jobs"><span class="empty-icon"><app-icon name="briefcase" [size]="24"></app-icon></span><strong>Belum ada lowongan yang dibuka</strong>Gabung ke Talent Pool agar kami bisa menghubungi Anda saat ada posisi yang sesuai.</div>
      }
    }
    
    <aside class="invite" aria-label="Gabung Talent Pool">
      <div>
        <h3>Belum menemukan posisi yang sesuai?</h3>
        <p>Lengkapi profil Anda dan bergabunglah dalam Talent Pool Sarinah. Buka kesempatan untuk terhubung dengan peluang karier di masa mendatang.</p>
      </div>
      <a class="btn btn-primary" [routerLink]="talentPoolLink">{{ talentPoolLabel }}</a>
    </aside>
    `
})
export class OpenPositionsComponent implements OnInit {
  readonly fmt = FMT;
  jobs: JobListing[] = [];
  loading = true;
  error = '';
  query = '';
  category = '';
  contractType = '';
  location = '';
  disabilityOnly = false;

  constructor(private jobsApi: PublicJobService, public auth: TalentAuthService) {}

  get talentPoolLink(): string {
    if (!this.auth.authenticated) return '/register';
    return this.auth.session?.onboardingCompleted === false ? '/onboarding' : '/portal';
  }

  get talentPoolLabel(): string {
    if (!this.auth.authenticated) return 'Gabung Talent Pool';
    return this.auth.session?.onboardingCompleted === false ? 'Lengkapi profil' : 'Lihat profil saya';
  }

  get categories(): string[] { return this.distinct((job) => job.department); }
  get contractTypes(): string[] { return this.distinct((job) => job.employmentType); }
  get locations(): string[] { return this.distinct((job) => job.location); }

  get filtering(): boolean {
    return !!(this.query.trim() || this.category || this.contractType || this.location || this.disabilityOnly);
  }

  /** Penyaringan di browser: daftar lowongan publik dimuat sekaligus (maks. 100). */
  get filteredJobs(): JobListing[] {
    const q = this.query.trim().toLowerCase();
    return this.jobs.filter((job) =>
      (!q || [job.title, job.department].some((v) => (v || '').toLowerCase().includes(q)))
      && (!this.category || job.department === this.category)
      && (!this.contractType || job.employmentType === this.contractType)
      && (!this.location || job.location === this.location)
      && (!this.disabilityOnly || !!job.disabilityFriendly));
  }

  resetFilters(): void {
    this.query = '';
    this.category = '';
    this.contractType = '';
    this.location = '';
    this.disabilityOnly = false;
  }

  private distinct(pick: (job: JobListing) => string | null | undefined): string[] {
    const values = new Set(this.jobs.map(pick).map((v) => (v || '').trim()).filter(Boolean));
    return [...values].sort((a, b) => a.localeCompare(b, 'id'));
  }

  ngOnInit(): void {
    this.loadJobs();
  }

  loadJobs(): void {
    this.loading = true;
    this.error = '';
    this.jobsApi.list().subscribe({
      next: (result: any) => {
        this.jobs = Array.isArray(result) ? result : (result?.content || []);
        this.loading = false;
      },
      error: (error) => {
        this.error = apiErrorMessage(error, 'Periksa koneksi internet Anda, lalu coba lagi.');
        this.loading = false;
      },
    });
  }
}
