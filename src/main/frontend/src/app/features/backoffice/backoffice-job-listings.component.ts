import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { BackofficeOverlayDirective } from '../../shared/backoffice-overlay.directive';
import { BackofficeLayoutComponent } from '../../shared/backoffice-layout.component';
import { BackofficeApiService } from '../../core/service/api/backoffice-api.service';
import { FMT } from '../../shared/labels';
import { IconComponent } from '../../shared/icon.component';
import { TALENT_OPTIONS } from '../../shared/talent-options';
import { CandidateProfileSectionsComponent } from '../../shared/candidate-profile-sections.component';
import { RichTextComponent, emptySections } from '../../shared/rich-text.component';
import { PaginationComponent } from '../../shared/pagination.component';
import { ColumnFilterComponent, SortDir } from '../../shared/column-filter.component';
import { apiErrorMessage } from '../../core/util/api-error';

type AppKey = 'name' | 'fungsi' | 'pengalaman' | 'lokasi' | 'review' | 'penilaian';

const DESC_TEMPLATES = {
  id: {
    responsibilities: 'Tanggung Jawab', qualifications: 'Kualifikasi', benefits: 'Benefit',
    point: 'Poin', list: 'Daftar', preview: 'Pratinjau', fullTemplate: 'Template lengkap',
    skeleton: 'Tanggung Jawab:\n- \n\nKualifikasi:\n1. \n\nBenefit:\n- \n',
    placeholder: 'Tanggung Jawab:\n- Merancang dan menganalisa permintaan layanan umum\n\nKualifikasi:\n1. Sarjana (S1) Manajemen atau terkait\n2. Pengalaman min. 3 tahun',
  },
  en: {
    responsibilities: 'Responsibilities', qualifications: 'Qualifications', benefits: 'Benefits',
    point: 'Point', list: 'List', preview: 'Preview', fullTemplate: 'Full template',
    skeleton: 'Responsibilities:\n- \n\nQualifications:\n1. \n\nBenefits:\n- \n',
    placeholder: 'Responsibilities:\n- Design and analyze general service requests\n\nQualifications:\n1. Bachelor degree in Management or related field\n2. Minimum 3 years of experience',
  },
} as const;

@Component({
    selector: 'app-backoffice-job-listings',
    imports: [CommonModule, FormsModule, RouterLink, BackofficeLayoutComponent, BackofficeOverlayDirective, IconComponent, PaginationComponent, ColumnFilterComponent, RichTextComponent, CandidateProfileSectionsComponent],
    template: `
    <app-backoffice-layout active="jobs">
      <div class="bo-head">
        <div>
          <h1>Lowongan</h1>
          <p>Buat lowongan, buka untuk pelamar, dan tutup saat posisi sudah terisi.</p>
        </div>
        <div class="bo-actions">
          <form (ngSubmit)="search()" role="search" class="bo-search">
            <span class="sr-only">Cari lowongan</span>
            <app-icon name="search" [size]="16"></app-icon>
            <input [(ngModel)]="q" name="q" placeholder="Cari posisi atau unit kerja">
          </form>
          <button class="btn btn-primary" (click)="openCreate()"><app-icon name="plus" [size]="16"></app-icon> Buat lowongan</button>
        </div>
      </div>
    
      @if (loading) {
        <p class="muted">Memuat lowongan…</p>
      }
    
      <section class="job-cards">
        @for (job of rows; track job) {
          <article class="job-card">
            <div class="job-card-top">
              <span class="tag" [ngClass]="'tag-' + fmt.tone(job.status)">{{ fmt.label(job.status) }}</span>
              <button type="button" class="applicant-link" (click)="openApplicants(job)" [disabled]="!job.applicationCount" [attr.aria-label]="'Lihat ' + (job.applicationCount || 0) + ' kandidat untuk ' + job.title">
                <span class="applicant-total"><app-icon name="users" [size]="14"></app-icon> {{ job.applicationCount || 0 }} kandidat</span>
                @if (job.applicationCount) {
                  <small class="applicant-split">{{ selfApplied(job) }} melamar sendiri · {{ job.addedByHrCount || 0 }} dari HC</small>
                }
              </button>
            </div>
            <div class="job-card-head">
              <h2><button type="button" class="job-title-link" (click)="openApplicants(job)">{{ job.title }}</button></h2>
              <p class="dept">{{ job.department || 'Sarinah' }}@if (job.location) { · {{ job.location }}}</p>
              @if (job.disabilityFriendly) {
                <span class="tag-disability"><app-icon name="accessible" [size]="14"></app-icon> Terbuka bagi Penyandang Disabilitas</span>
              }
            </div>
            <dl class="job-meta">
              <div><dt>Kebutuhan</dt><dd>{{ job.openings || 0 }} orang</dd></div>
              <div><dt>Tipe</dt><dd [class.empty-val]="!job.employmentType">{{ job.employmentType ? fmt.label(job.employmentType) : 'Belum diisi' }}</dd></div>
              <div><dt>Batas lamaran</dt>
                <dd [class.empty-val]="!job.applicationDeadline" [class.overdue]="deadlinePassed(job)">
                  {{ job.applicationDeadline ? fmt.fullDate(job.applicationDeadline) : 'Belum diisi' }}@if (deadlinePassed(job)) { <small>· lewat</small>}
                </dd>
              </div>
            </dl>
            <div class="job-card-actions">
              <button class="icon-btn job-delete" (click)="askDelete(job)" [attr.aria-label]="'Hapus ' + job.title" title="Hapus lowongan"><app-icon name="trash" [size]="17"></app-icon></button>
              <div class="job-card-main-actions">
                <button class="btn btn-secondary btn-sm" (click)="openEdit(job)"><app-icon name="edit" [size]="15"></app-icon> Ubah</button>
                @if (job.status === 'DRAFT') {
                  <button class="btn btn-primary btn-sm" (click)="changeStatus(job, 'PUBLISHED')">Buka lowongan</button>
                }
                @if (job.status === 'PUBLISHED') {
                  <button class="btn btn-secondary btn-sm" (click)="changeStatus(job, 'CLOSED')">Tutup lowongan</button>
                }
                @if (job.status === 'CLOSED') {
                  <button class="btn btn-secondary btn-sm" (click)="changeStatus(job, 'DRAFT')"><app-icon name="undo" [size]="15"></app-icon> Jadikan private</button>
                }
              </div>
            </div>
          </article>
        }
      </section>
    
      @if (!rows.length && !loading) {
        <div class="empty">
          <strong>{{ q.trim() ? 'Tidak ada lowongan yang cocok' : 'Belum ada lowongan' }}</strong>
          {{ q.trim() ? 'Coba kata kunci lain.' : 'Buat lowongan pertama untuk mulai menerima pelamar.' }}
        </div>
      }
    
      @if (total > 0) {
        <div class="page-footer">
          <app-pagination [page]="page" [size]="size" [total]="total" [sizes]="[8, 16, 40]" (pageChange)="goToPage($event)" (sizeChange)="changeSize($event)"></app-pagination>
        </div>
      }
    
      @if (drawerOpen) {
        <div class="drawer-backdrop" (click)="closeOnBackdrop($event)">
          <aside class="drawer" [boOverlay]="true" (overlayClose)="closeDrawer()" role="dialog" aria-modal="true" aria-labelledby="job-form-title">
            <header class="drawer-head">
              <div>
                <h2 id="job-form-title">{{ editingId ? 'Ubah lowongan' : 'Buat lowongan' }}</h2>
                <p>Lowongan berstatus Dibuka langsung tampil di portal kandidat.</p>
              </div>
              <button type="button" class="icon-btn" (click)="closeDrawer()" aria-label="Tutup"><app-icon name="x"></app-icon></button>
            </header>
            <div class="drawer-body">
              <div class="form-stack">
                <label class="field">Nama posisi<input [(ngModel)]="form.title" placeholder="Contoh: Retail Operations Supervisor"></label>
                <div class="form-grid">
                  <label class="field">Unit kerja
                    <select [(ngModel)]="form.department">
                      <option value="">Pilih unit kerja</option>
                      @for (o of departmentOptions; track o) {
                        <option [value]="o">{{ o }}</option>
                      }
                    </select>
                  </label>
                  <label class="field">Lokasi
                    <select [(ngModel)]="form.location">
                      <option value="">Pilih lokasi</option>
                      @for (o of locationOptions; track o) {
                        <option [value]="o">{{ o }}</option>
                      }
                    </select>
                  </label>
                  <label class="field">Tipe pekerjaan
                    <select [(ngModel)]="form.employmentType">
                      <option value="">Tidak ditentukan</option>
                      <option value="FULL_TIME">Penuh waktu</option>
                      <option value="PART_TIME">Paruh waktu</option>
                      <option value="CONTRACT">Kontrak</option>
                      <option value="INTERNSHIP">Magang</option>
                      <option value="TEMPORARY">Sementara</option>
                    </select>
                  </label>
                  <label class="field">Jumlah kebutuhan<input type="number" min="1" [(ngModel)]="form.openings"></label>
                  <label class="field">Batas lamaran<input type="date" [(ngModel)]="form.applicationDeadline"></label>
                  <label class="check disability-check">
                    <input type="checkbox" [(ngModel)]="form.disabilityFriendly">
                    <span><strong><app-icon name="accessible" [size]="16"></app-icon> Terbuka bagi Penyandang Disabilitas</strong>
                      <small>Centang apabila lowongan ini terbuka bagi pelamar penyandang disabilitas.</small></span>
                  </label>
                  <label class="field">Status
                    <select [(ngModel)]="form.status">
                      <option value="DRAFT">Private</option>
                      <option value="PUBLISHED">Dibuka</option>
                      <option value="CLOSED">Ditutup</option>
                    </select>
                  </label>
                </div>
                <div class="field desc-field">
                  <span>Deskripsi</span>
                  <div class="desc-tools" role="toolbar" aria-label="Format deskripsi">
                    <span class="desc-lang" role="group" aria-label="Bahasa template">
                      <button type="button" [attr.aria-pressed]="descLang === 'id'" (click)="descLang = 'id'">ID</button>
                      <button type="button" [attr.aria-pressed]="descLang === 'en'" (click)="descLang = 'en'">EN</button>
                    </span>
                    <button type="button" (click)="insertText(desc, tpl.responsibilities + ':\n', true)">{{ tpl.responsibilities }}</button>
                    <button type="button" (click)="insertText(desc, tpl.qualifications + ':\n', true)">{{ tpl.qualifications }}</button>
                    <button type="button" (click)="insertText(desc, tpl.benefits + ':\n', true)">{{ tpl.benefits }}</button>
                    <button type="button" (click)="insertText(desc, '- ')">&bull; {{ tpl.point }}</button>
                    <button type="button" (click)="insertText(desc, '1. ')">1. {{ tpl.list }}</button>
                    <button type="button" (click)="insertText(desc, tpl.skeleton, true)">{{ tpl.fullTemplate }}</button>
                    <button type="button" class="desc-preview-toggle" [attr.aria-pressed]="showPreview" (click)="showPreview = !showPreview">{{ tpl.preview }}</button>
                  </div>
                  <textarea #desc rows="10" name="description" [(ngModel)]="form.description" [placeholder]="tpl.placeholder"></textarea>
                  <small class="muted">Baris yang berakhiran ":" menjadi sub-judul; baris berawalan "-" atau "1." menjadi daftar di halaman lowongan.</small>
                  @if (showPreview) {
                    <div class="desc-preview prose"><app-rich-text [text]="form.description"></app-rich-text></div>
                  }
                </div>
                @if (error) {
                  <div class="alert alert-error" role="alert"><app-icon name="alert"></app-icon><span>{{ error }}</span></div>
                }
              </div>
            </div>
            <footer class="drawer-foot">
              <button class="btn btn-secondary" (click)="closeDrawer()" [disabled]="saving">Batal</button>
              <button class="btn btn-primary" (click)="save()" [disabled]="saving">{{ saving ? 'Menyimpan…' : (editingId ? 'Simpan perubahan' : 'Buat lowongan') }}</button>
            </footer>
          </aside>
        </div>
      }
    
      @if (applicantsJob) {
        <div class="drawer-backdrop" (click)="closeApplicantsOnBackdrop($event)">
          <aside class="drawer xwide" [boOverlay]="true" (overlayClose)="closeApplicants()" role="dialog" aria-modal="true" aria-labelledby="applicants-title">
            <header class="drawer-head">
              <div>
                <h2 id="applicants-title">{{ reviewing ? reviewing.candidateName : 'Pelamar ' + applicantsJob.title }}</h2>
                @if (!reviewing) {
                  <p>{{ applicants.length }} kandidat: {{ applicantsBySource(false) }} melamar sendiri, {{ applicantsBySource(true) }} ditambahkan HC · {{ potentialCount }} ditandai potensial</p>
                }
                @if (reviewing) {
                  <p>Review pelamar · {{ applicantsJob.title }}</p>
                }
              </div>
              <button type="button" class="icon-btn" (click)="closeApplicants()" aria-label="Tutup"><app-icon name="x"></app-icon></button>
            </header>
            @if (reviewing) {
              <div class="drawer-body">
                @if (reviewError) {
                  <div class="alert alert-error" role="alert"><app-icon name="alert"></app-icon><span>{{ reviewError }}</span></div>
                }
                @if (!reviewDetail && !reviewError) {
                  <p class="muted">Memuat profil kandidat…</p>
                }
                @if (reviewDetail) {
                  <div class="drawer-actions" style="display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 12px">
                    <button class="btn btn-primary btn-sm" (click)="api.downloadCv(reviewDetail.id, 'CV-' + reviewDetail.fullName + '.pdf')" [disabled]="!reviewDetail.cvOriginalName"><app-icon name="download" [size]="16"></app-icon> {{ reviewDetail.cvOriginalName ? 'Unduh CV' : 'CV belum ada' }}</button>
                    <button class="btn btn-secondary btn-sm" (click)="api.viewCv(reviewDetail.id)" [disabled]="!reviewDetail.cvOriginalName"><app-icon name="eye" [size]="16"></app-icon> Lihat CV</button>
                  </div>
                  <app-candidate-profile-sections [selected]="reviewDetail"></app-candidate-profile-sections>
                }
              </div>
            }
            @if (!reviewing) {
              <div class="drawer-body">
                @if (applicants.length) {
                  <div class="segmented applicant-filter" role="tablist" aria-label="Filter pelamar">
                    <button type="button" role="tab" [class.active]="!onlyPotential" [attr.aria-selected]="!onlyPotential" (click)="onlyPotential = false">Semua ({{ applicants.length }})</button>
                    <button type="button" role="tab" [class.active]="onlyPotential" [attr.aria-selected]="onlyPotential" (click)="onlyPotential = true">Potensial ({{ potentialCount }})</button>
                  </div>
                }
                @if (applicantsLoading) {
                  <p class="muted">Memuat pelamar…</p>
                }
                @if (applicantsError) {
                  <div class="alert alert-error" role="alert"><app-icon name="alert"></app-icon><span>{{ applicantsError }}</span></div>
                }
                @if (!applicantsLoading && !applicantsError && !applicants.length) {
                  <p class="muted">Belum ada pelamar.</p>
                }
                @if (applicants.length && onlyPotential && !potentialCount) {
                  <p class="muted">Belum ada pelamar yang ditandai potensial.</p>
                }
                @if (applicants.length && !visibleApplicants.length && (hasApplicantFilters || !onlyPotential)) {
                  <p class="muted">Tidak ada pelamar yang cocok dengan filter. <button type="button" class="filter-reset" (click)="clearApplicantFilters()">Hapus semua filter</button></p>
                }
                @if (hasApplicantFilters && visibleApplicants.length) {
                  <p style="text-align: right; margin: 0 0 8px"><button type="button" class="filter-reset" (click)="clearApplicantFilters()">Hapus semua filter</button></p>
                }
                @if (visibleApplicants.length) {
                  <div class="table-wrap">
                    <table class="table applicant-table">
                      <thead><tr>
                        @for (col of applicantColumns; track col) {
                          <th><app-column-filter [label]="col.label" [options]="applicantOptions(col.key)" [selected]="applicantFilters[col.key]" [sort]="applicantSort?.key === col.key ? applicantSort!.dir : null" (selectedChange)="setApplicantFilter(col.key, $event)" (sortChange)="setApplicantSort(col.key, $event)"></app-column-filter></th>
                        }
                        <th><span class="sr-only">CV</span></th>
                      </tr></thead>
                      <tbody>
                        @for (a of visibleApplicants; track a) {
                          <tr>
                            <td style="min-width: 160px"><strong>{{ a.candidateName }}</strong><small>{{ a.candidate?.email }}</small><small>{{ a.addedByHr ? 'Ditambahkan' : 'Melamar' }} {{ fmt.fullDate(a.appliedAt) }} · {{ fmt.label(a.stage) }}</small><span class="source-tag" [class.hr]="a.addedByHr">{{ a.addedByHr ? 'Ditambahkan HC' : 'Melamar sendiri' }}</span></td>
                            <td style="min-width: 140px">{{ a.candidate?.jobInterests?.length ? a.candidate.jobInterests.join(', ') : (a.candidate?.relatedPosition || '-') }}</td>
                            <td style="min-width: 170px">
                              @if (a.candidate?.lastExperience; as exp) {
                                <strong>{{ exp.position }}</strong><small>{{ exp.company }}</small><small>{{ fmt.lastExperiencePeriod(exp) }}</small>
                              } @else {
                                -
                              }
                            </td>
                            <td style="min-width: 120px">{{ a.candidate?.preferredLocations?.length ? a.candidate.preferredLocations.join(', ') : '-' }}</td>
                            <td class="review-cell">
                              <span class="tag" [ngClass]="a.candidate?.reviewed ? 'tag-positive' : 'tag-neutral'">{{ a.candidate?.reviewed ? 'Sudah direview' : 'Belum review' }}</span>
                              @if (a.status === 'WITHDRAWN') {
                                <span class="tag tag-negative" [title]="a.withdrawnAt ? 'Ditarik ' + fmt.fullDate(a.withdrawnAt) : ''">Withdraw</span>
                              }
                            </td>
                            <td>
                              <button type="button" class="potential-btn" [class.on]="a.potential" [attr.aria-pressed]="a.potential"
                                (click)="togglePotential(a)" [disabled]="a.saving" [attr.aria-label]="(a.potential ? 'Hapus tag potensial ' : 'Tandai potensial ') + a.candidateName"
                                [title]="a.potential ? 'Sudah di Pipeline' : 'Masukkan ke Pipeline; lamaran di tahap Baru pindah ke Screening'">
                                <app-icon [name]="a.potential ? 'check' : 'plus'" [size]="14"></app-icon> {{ a.potential ? 'Potensial' : 'Tandai potensial' }}
                              </button>
                            </td>
                            <td class="actions">
                              <div class="row-actions">
                                <button type="button" class="icon-btn" (click)="reviewApplicant(a)" [attr.aria-label]="'Review profil ' + a.candidateName" title="Review profil kandidat"><app-icon name="eye" [size]="16"></app-icon></button>
                                <button class="icon-btn" (click)="api.downloadCv(a.candidateId, 'CV-' + a.candidateName + '.pdf')" [disabled]="!a.candidate?.hasCv" [attr.aria-label]="'Unduh CV ' + a.candidateName" title="Unduh CV"><app-icon name="download" [size]="16"></app-icon></button>
                              </div>
                            </td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                }
              </div>
            }
            @if (reviewing) {
              <footer class="drawer-foot">
                <button class="btn btn-secondary" (click)="backToApplicants()"><app-icon name="arrow-left" [size]="16"></app-icon> Kembali ke daftar pelamar</button>
              </footer>
            }
            @if (!reviewing) {
              <footer class="drawer-foot">
                <button class="btn btn-secondary" (click)="closeApplicants()">Tutup</button>
                <a class="btn btn-primary" routerLink="/admin/applications" (click)="closeApplicants()">Kelola tahap di Pipeline</a>
              </footer>
            }
          </aside>
        </div>
      }
    
      @if (deleteTarget) {
        <div class="modal-backdrop" (click)="deleteTarget = null">
          <section class="modal" role="alertdialog" aria-modal="true" aria-labelledby="delete-title" (click)="$event.stopPropagation()" style="max-width: 440px">
            <header class="drawer-head"><div><h2 id="delete-title">Hapus lowongan?</h2><p>{{ deleteTarget.title }}</p></div></header>
            <div class="modal-body">
              <p>Lowongan yang dihapus tidak bisa dikembalikan. Lowongan yang sudah punya pelamar atau jadwal interview tidak bisa dihapus; tutup saja lowongannya.</p>
              @if (deleteError) {
                <div class="alert alert-error" role="alert"><app-icon name="alert"></app-icon><span>{{ deleteError }}</span></div>
              }
            </div>
            <footer class="modal-foot">
              <button class="btn btn-secondary" (click)="deleteTarget = null" [disabled]="deleting">Batal</button>
              <button class="btn btn-danger" (click)="confirmDelete()" [disabled]="deleting">{{ deleting ? 'Menghapus…' : 'Hapus lowongan' }}</button>
            </footer>
          </section>
        </div>
      }
    </app-backoffice-layout>
    `
})
export class BackofficeJobListingsComponent implements OnInit {
  showPreview = false;
  /** Bahasa template deskripsi lowongan (hanya memengaruhi teks yang disisipkan). */
  descLang: 'id' | 'en' = 'id';

  get tpl() { return DESC_TEMPLATES[this.descLang]; }

  /** Sisipkan potongan teks di posisi kursor deskripsi; sub-judul diberi baris kosong di depan bila perlu. */
  insertText(el: HTMLTextAreaElement, snippet: string, heading = false): void {
    const value = this.form.description || '';
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? start;
    const before = value.slice(0, start);
    let prefix = '';
    if (before && !before.endsWith('\n')) prefix = '\n';
    if (heading && before.trim()) prefix = before.endsWith('\n\n') ? '' : (before.endsWith('\n') ? '\n' : '\n\n');
    const text = prefix + snippet;
    const caret = start + text.length;
    el.value = before + text + value.slice(end);
    el.focus();
    el.setSelectionRange(caret, caret);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }

  readonly fmt = FMT;
  rows: any[] = [];
  q = '';
  loading = false;
  saving = false;
  drawerOpen = false;
  editingId: string | null = null;
  error = '';

  form: any = this.emptyForm();

  constructor(public api: BackofficeApiService) {}

  ngOnInit(): void {
    this.load();
  }

  page = 0;
  size = 8;
  total = 0;

  search(): void {
    this.page = 0;
    this.load();
  }

  goToPage(page: number): void {
    this.page = page;
    this.load();
  }

  changeSize(size: number): void {
    this.size = size;
    this.page = 0;
    this.load();
  }

  load(): void {
    this.loading = true;
    this.api.jobListings(this.q, this.page, this.size).subscribe({
      next: (result) => {
        this.total = result?.totalElements ?? 0;
        if (!(result?.content || []).length && this.page > 0) { this.page = Math.max(0, (result?.totalPages ?? 1) - 1); this.load(); return; }
        this.rows = result?.content || [];
        this.loading = false;
      },
      error: () => this.loading = false,
    });
  }

  openCreate(): void {
    this.editingId = null;
    this.form = this.emptyForm();
    this.error = '';
    this.drawerOpen = true;
  }

  openEdit(job: any): void {
    this.editingId = job.id;
    this.form = {
      title: job.title || '',
      department: job.department || '',
      location: job.location || '',
      employmentType: job.employmentType || '',
      description: job.description || '',
      openings: Number(job.openings || 1),
      applicationDeadline: job.applicationDeadline || '',
      status: job.status || 'DRAFT',
      disabilityFriendly: !!job.disabilityFriendly,
    };
    this.error = '';
    this.drawerOpen = true;
  }

  closeDrawer(): void {
    this.drawerOpen = false;
    this.editingId = null;
    this.error = '';
  }

  applicantsJob: any = null;
  applicants: any[] = [];
  applicantsLoading = false;
  applicantsError = '';

  applicantsBySource(byHr: boolean): number {
    return this.applicants.filter((a) => !!a.addedByHr === byHr).length;
  }

  /** Kandidat yang melamar sendiri lewat portal (total dikurangi yang ditambahkan HC). */
  selfApplied(job: any): number {
    return Math.max(0, (Number(job.applicationCount) || 0) - (Number(job.addedByHrCount) || 0));
  }

  /** Batas lamaran sudah lewat (lowongan masih dibuka). */
  deadlinePassed(job: any): boolean {
    if (!job.applicationDeadline || job.status !== 'PUBLISHED') return false;
    const end = new Date(job.applicationDeadline + (String(job.applicationDeadline).length <= 10 ? 'T23:59:59' : ''));
    return !isNaN(end.getTime()) && end.getTime() < Date.now();
  }

  openApplicants(job: any): void {
    this.applicantsJob = job;
    this.onlyPotential = false;
    this.clearApplicantFilters();
    this.applicantSort = null;
    this.applicants = [];
    this.applicantsError = '';
    this.applicantsLoading = true;
    this.api.jobApplications(job.id).subscribe({
      next: (result) => { this.applicants = result?.content || []; this.applicantsLoading = false; },
      error: () => { this.applicantsLoading = false; this.applicantsError = 'Daftar pelamar belum bisa dimuat. Coba lagi.'; },
    });
  }

  reviewing: any = null;
  reviewDetail: any = null;
  reviewError = '';

  /** Tampilkan profil pelamar langsung di panel ini, tanpa pindah ke menu Kandidat. */
  reviewApplicant(a: any): void {
    this.reviewing = a;
    this.reviewDetail = null;
    this.reviewError = '';
    this.api.candidateDetail(a.candidateId).subscribe({
      next: (detail) => this.reviewDetail = detail,
      error: () => this.reviewError = 'Profil kandidat belum bisa dimuat. Coba lagi.',
    });
  }

  backToApplicants(): void {
    this.reviewing = null;
    this.reviewDetail = null;
    this.reviewError = '';
  }

  onlyPotential = false;
  deleteTarget: any = null;
  deleteError = '';
  deleting = false;

  get potentialCount(): number {
    return this.applicants.filter((a) => a.potential).length;
  }

  readonly applicantColumns: { key: AppKey; label: string }[] = [
    { key: 'name', label: 'Nama kandidat' },
    { key: 'fungsi', label: 'Fungsi diminati' },
    { key: 'pengalaman', label: 'Pengalaman terakhir' },
    { key: 'lokasi', label: 'Lokasi diminati' },
    { key: 'review', label: 'Review' },
    { key: 'penilaian', label: 'Penilaian' },
  ];
  applicantFilters: Record<AppKey, string[] | null> = { name: null, fungsi: null, pengalaman: null, lokasi: null, review: null, penilaian: null };
  applicantSort: { key: AppKey; dir: SortDir } | null = null;
  private optionMemo: { sig: string; map: Partial<Record<AppKey, string[]>> } = { sig: '', map: {} };
  private static readonly BLANK = '(Kosong)';

  get hasApplicantFilters(): boolean {
    return Object.values(this.applicantFilters).some((f) => f !== null);
  }

  private applicantValues(a: any, key: AppKey): string[] {
    const c = a.candidate;
    let list: string[] = [];
    switch (key) {
      case 'name': list = [a.candidateName]; break;
      case 'fungsi': list = c?.jobInterests?.length ? c.jobInterests : [c?.relatedPosition]; break;
      case 'pengalaman': list = [c?.lastExperience?.position]; break;
      case 'lokasi': list = c?.preferredLocations || []; break;
      case 'review': list = [c?.reviewed ? 'Sudah direview' : 'Belum review', a.status === 'WITHDRAWN' ? 'Withdraw' : '']; break;
      case 'penilaian': list = [a.potential ? 'Potensial' : 'Belum ditandai']; break;
    }
    list = list.map((v) => (v || '').trim()).filter(Boolean);
    return list.length ? list : [BackofficeJobListingsComponent.BLANK];
  }

  applicantOptions(key: AppKey): string[] {
    const sig = this.applicants.map((a) => a.id + (a.potential ? 1 : 0) + (a.candidate?.reviewed ? 1 : 0) + (a.status || '')).join(',');
    if (this.optionMemo.sig !== sig) this.optionMemo = { sig, map: {} };
    return this.optionMemo.map[key] ||= (() => {
      const blank = BackofficeJobListingsComponent.BLANK;
      const set = new Set<string>();
      this.applicants.forEach((a) => this.applicantValues(a, key).forEach((v) => set.add(v)));
      const list = [...set].filter((v) => v !== blank).sort((x, y) => x.localeCompare(y, 'id'));
      return set.has(blank) ? [...list, blank] : list;
    })();
  }

  setApplicantFilter(key: AppKey, selected: string[] | null): void {
    this.applicantFilters = { ...this.applicantFilters, [key]: selected };
    this.viewMemo = null;
  }

  setApplicantSort(key: AppKey, dir: SortDir): void {
    this.applicantSort = dir ? { key, dir } : null;
    this.viewMemo = null;
  }

  clearApplicantFilters(): void {
    this.applicantFilters = { name: null, fungsi: null, pengalaman: null, lokasi: null, review: null, penilaian: null };
    this.viewMemo = null;
  }

  private viewMemo: { sig: string; rows: any[] } | null = null;

  get visibleApplicants(): any[] {
    const sig = [this.applicants.map((a) => a.id + (a.potential ? 1 : 0) + (a.candidate?.reviewed ? 1 : 0)).join(','), this.onlyPotential, JSON.stringify(this.applicantFilters), JSON.stringify(this.applicantSort)].join('|');
    if (this.viewMemo?.sig === sig) return this.viewMemo.rows;
    const blank = BackofficeJobListingsComponent.BLANK;
    let rows = (this.onlyPotential ? this.applicants.filter((a) => a.potential) : this.applicants).filter((a) =>
      this.applicantColumns.every(({ key }) => {
        const selected = this.applicantFilters[key];
        return selected === null || this.applicantValues(a, key).some((v) => selected.includes(v));
      }));
    if (this.applicantSort) {
      const { key, dir } = this.applicantSort;
      const sign = dir === 'asc' ? 1 : -1;
      const keyOf = (a: any) => [...this.applicantValues(a, key)].sort((x, y) => x.localeCompare(y, 'id'))[0];
      rows = [...rows].sort((a, b) => {
        const x = keyOf(a), y = keyOf(b);
        if (x === blank && y !== blank) return 1;
        if (y === blank && x !== blank) return -1;
        return sign * x.localeCompare(y, 'id');
      });
    }
    this.viewMemo = { sig, rows };
    return rows;
  }

  togglePotential(application: any): void {
    const next = !application.potential;
    application.saving = true;
    this.api.updateApplicationPotential(application.id, next).subscribe({
      next: (updated) => {
        // Ditandai potensial = masuk Pipeline; lamaran di tahap Baru otomatis pindah ke Screening.
        application.potential = updated.potential;
        application.stage = updated.stage;
        application.status = updated.status;
        application.saving = false;
      },
      error: () => { application.saving = false; this.applicantsError = 'Tag belum tersimpan. Coba lagi.'; },
    });
  }

  askDelete(job: any): void {
    this.deleteTarget = job;
    this.deleteError = '';
  }

  confirmDelete(): void {
    if (!this.deleteTarget) return;
    this.deleting = true;
    this.api.deleteJobListing(this.deleteTarget.id).subscribe({
      next: () => { this.deleting = false; this.deleteTarget = null; this.load(); },
      error: (error) => { this.deleting = false; this.deleteError = apiErrorMessage(error, 'Lowongan belum bisa dihapus. Coba lagi.'); },
    });
  }

  closeApplicants(): void {
    this.applicantsJob = null;
    this.backToApplicants();
  }

  closeApplicantsOnBackdrop(event: MouseEvent): void {
    if ((event.target as HTMLElement).classList.contains('drawer-backdrop')) this.closeApplicants();
  }

  closeOnBackdrop(event: MouseEvent): void {
    if ((event.target as HTMLElement).classList.contains('drawer-backdrop')) {
      this.closeDrawer();
    }
  }

  save(): void {
    this.error = '';

    if (!this.form.title?.trim()) {
      this.error = 'Isi nama posisi.';
      return;
    }


    if (!this.form.openings || Number(this.form.openings) < 1) {
      this.error = 'Jumlah kebutuhan minimal 1 orang.';
      return;
    }

    const empty = emptySections(this.form.description || '');
    if (empty.length) {
      this.error = `Sub-judul ${empty.map((h) => '"' + h + '"').join(', ')} di deskripsi belum ada isinya. Isi poinnya atau hapus sub-judulnya.`;
      return;
    }

    const payload = {
      title: this.form.title.trim(),
      department: this.form.department?.trim() || null,
      location: this.form.location?.trim() || null,
      employmentType: this.form.employmentType || null,
      description: this.form.description?.trim() || null,
      openings: Number(this.form.openings),
      applicationDeadline: this.form.applicationDeadline || null,
      status: this.form.status,
      disabilityFriendly: !!this.form.disabilityFriendly,
    };

    this.saving = true;

    const request = this.editingId
      ? this.api.updateJobListing(this.editingId, payload)
      : this.api.createJobListing(payload);

    request.subscribe({
      next: () => {
        this.saving = false;
        this.closeDrawer();
        this.load();
      },
      error: (err) => {
        this.saving = false;
        this.error = apiErrorMessage(err, 'Lowongan belum tersimpan. Periksa isian lalu coba lagi.');
      },
    });
  }

  changeStatus(job: any, status: 'DRAFT' | 'PUBLISHED' | 'CLOSED'): void {
    const message =
      status === 'CLOSED'
        ? `Tutup lowongan "${job.title}"?`
        : status === 'PUBLISHED'
          ? `Buka lowongan "${job.title}" untuk pelamar?`
          : `Jadikan lowongan "${job.title}" sebagai private?`;

    if (!window.confirm(message)) return;

    this.api.updateJobListingStatus(job.id, status).subscribe({
      next: (updated) => {
        Object.assign(job, updated);
      },
      error: (err) => {
        window.alert(apiErrorMessage(err, 'Status lowongan belum berubah. Coba lagi.'));
      },
    });
  }

  get departmentOptions(): string[] { return this.withCurrent(TALENT_OPTIONS.functions, this.form?.department); }
  get locationOptions(): string[] { return this.withCurrent(TALENT_OPTIONS.locations, this.form?.location); }
  private withCurrent(list: string[], current: string): string[] {
    return current && !list.includes(current) ? [...list, current] : list;
  }

  private emptyForm(): any {
    return {
      title: '',
      department: '',
      location: '',
      employmentType: '',
      description: '',
      openings: 1,
      applicationDeadline: '',
      status: 'DRAFT',
      disabilityFriendly: false,
    };
  }
}
