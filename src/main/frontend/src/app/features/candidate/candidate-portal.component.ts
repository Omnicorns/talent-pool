import { CommonModule } from '@angular/common';
import { Component, DestroyRef, HostListener, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TalentProfileDetailsComponent } from '../../shared/talent-profile-details.component';
import { CareerHeaderComponent } from '../../shared/career-header.component';
import { OrganizationsEditorComponent, organizationsError } from '../../shared/organizations-editor.component';
import { AchievementsEditorComponent, achievementsError, awardDocKey, projectDocKey } from '../../shared/achievements-editor.component';
import { CandidateProfile, EducationItem, JobApplication, SupportingUpload, TrainingCertification, WorkExperienceItem } from '../../core/models/talent.models';
import { TalentAuthService } from '../../core/service/api/talent-auth.service';
import { TalentPortalService } from '../../core/service/api/talent-portal.service';
import { FMT } from '../../shared/labels';
import { IconComponent } from '../../shared/icon.component';
import { WordLimitDirective } from '../../shared/word-limit.directive';
import { SearchSelectComponent } from '../../shared/search-select.component';
import { PostalRegionFieldComponent } from '../../shared/postal-region-field.component';
import { SocialAccountsFieldComponent } from '../../shared/social-accounts-field.component';
import { cleanSocial, socialError, socialList } from '../../shared/social-accounts';
import { ChoiceFieldComponent } from '../../shared/choice-field.component';
import { TagSelectComponent } from '../../shared/tag-select.component';
import { TALENT_OPTIONS } from '../../shared/talent-options';
import { translate } from '../../core/i18n/translator';
import { ProfilePhotoService } from '../../core/service/profile-photo.service';
import { ChangePasswordDialogComponent } from '../../shared/change-password-dialog.component';
import { ImageCropDialogComponent } from '../../shared/image-crop-dialog.component';
import { DocFileComponent } from '../../shared/doc-file.component';
import { FilePreview, FilePreviewDialogComponent } from '../../shared/file-preview-dialog.component';
import { clearRequired, highlightRequired } from '../../shared/required-fields';
import { scrollToSectionBelowHeader } from '../../shared/scroll-to-section';
import { apiErrorMessage } from '../../core/util/api-error';
import { uid } from '../../shared/uid';
import { shrinkImageToLimit } from '../../shared/shrink-image';

type DrawerSection = 'cv' | 'header' | 'personal' | 'interest' | 'about' | 'experience' | 'education' | 'training' | 'certification' | 'achievements' | 'organizations' | 'additional';

@Component({
    selector: 'app-candidate-portal',
    imports: [CommonModule, FormsModule, RouterLink, CareerHeaderComponent, TalentProfileDetailsComponent, IconComponent, ChoiceFieldComponent, SearchSelectComponent, WordLimitDirective, TagSelectComponent, PostalRegionFieldComponent, SocialAccountsFieldComponent, AchievementsEditorComponent, OrganizationsEditorComponent, ChangePasswordDialogComponent, ImageCropDialogComponent, DocFileComponent, FilePreviewDialogComponent],
    template: `
    @if (profile) {
      <div class="site">
        <app-career-header active="portal" [profilePictureUrl]="profilePictureUrl"></app-career-header>
        <main class="portal">
          <div class="container">
            @if (applicationSubmitted) {
              <div class="alert alert-success" role="status" style="margin-bottom: 20px">
                <app-icon name="check"></app-icon>
                <div><strong>Lamaran terkirim</strong><p>Pantau perkembangannya di bagian Lamaran saya di bawah.</p></div>
                <button type="button" class="icon-btn alert-dismiss" (click)="applicationSubmitted = false" aria-label="Tutup pesan"><app-icon name="x" [size]="16"></app-icon></button>
              </div>
            }
            <section class="profile-head">
              @if (profilePictureUrl) {
                <button type="button" class="avatar avatar-lg avatar-btn" (click)="photoPreviewOpen = true" aria-label="Lihat foto profil">
                  <img [src]="profilePictureUrl" [alt]="'Foto ' + profile.fullName">
                  <span class="avatar-zoom"><app-icon name="search" [size]="16"></app-icon></span>
                </button>
              } @else {
                <span class="avatar avatar-lg">{{ fmt.initials(profile.fullName) }}</span>
              }
              <div>
                <h1>{{ profile.fullName }}</h1>
                <p class="headline">{{ headline }}</p>
                <div class="contact-list">
                  <span><app-icon name="mail" [size]="16"></app-icon>{{ profile.email }}</span>
                  <span><app-icon name="phone" [size]="16"></app-icon>{{ profile.phone || 'Nomor belum diisi' }}</span>
                  <span><app-icon name="pin" [size]="16"></app-icon>{{ profile.preferredLocations.length ? profile.preferredLocations.join(', ') : 'Lokasi belum dipilih' }}</span>
                  @if (firstPortfolio) {
                    <span><app-icon name="link" [size]="16"></app-icon>{{ firstPortfolio }}</span>
                  }
                </div>
              </div>
              <div class="profile-head-actions">
                <button class="btn btn-secondary" (click)="openDrawer('header')"><app-icon name="edit" [size]="16"></app-icon> Ubah profil</button>
                <button class="btn btn-secondary" (click)="passwordDialogOpen = true"><app-icon name="shield" [size]="16"></app-icon> Ubah password</button>
              </div>
            </section>
            <div class="profile-layout">
              <div class="profile-main">
                <section class="profile-card">
                  <nav class="profile-tabs" aria-label="Bagian profil">
                    @for (tab of tabs; track tab) {
                      <button type="button" [class.active]="activeSection === tab.id"
                      [attr.aria-current]="activeSection === tab.id ? 'true' : null" (click)="scrollToSection(tab.id)">{{ tab.label }}</button>
                    }
                  </nav>
                  <section id="about" class="profile-section">
                    <div class="section-title"><h2>Tentang Saya</h2><button class="btn btn-ghost btn-sm" (click)="openDrawer('about')"><app-icon name="edit" [size]="16"></app-icon> Ubah</button></div>
                    <p class="about-copy" [class.placeholder]="!profile.about">{{ profile.about || 'Tulis ringkasan singkat tentang pengalaman dan tujuan karier Anda agar recruiter cepat memahami profil Anda.' }}</p>
                    <div class="interest-box">
                      <span class="interest-icon"><app-icon name="award" [size]="20"></app-icon></span>
                      <div><strong>Minat Karier</strong><p>{{ profile.jobInterests.length ? profile.jobInterests.join('  •  ') : 'Belum dipilih' }}</p></div>
                      <button type="button" class="btn btn-ghost btn-sm interest-edit" (click)="openDrawer('interest')" aria-label="Ubah minat karier"><app-icon name="edit" [size]="16"></app-icon> Ubah</button>
                    </div>
                  </section>
                  <section id="experiences" class="profile-section">
                    <div class="section-title"><h2>Pengalaman Kerja</h2><button class="btn btn-ghost btn-sm" (click)="openDrawer('experience')"><app-icon name="plus" [size]="16"></app-icon> Tambah</button></div>
                    @if (profile.workExperiences.length) {
                      <div class="timeline">
                        @for (item of profile.workExperiences; track item; let i = $index) {
                          <article class="timeline-item">
                            <span class="timeline-mark"><app-icon name="briefcase"></app-icon></span>
                            <div>
                              <h3>{{ item.position }} <button class="icon-btn" (click)="openDrawer('experience', i)" [attr.aria-label]="'Ubah ' + item.position"><app-icon name="edit" [size]="15"></app-icon></button></h3>
                              <p class="org">{{ item.companyName }}</p>
                              @if (item.description) {
                                <p class="desc">{{ item.description }}</p>
                              }
                              @if (item.details?.skills?.length || item.details?.tools?.length) {
                                <div class="chips" style="margin-top: 10px">
                                  @for (skill of (item.details?.skills || []).concat(item.details?.tools || []); track skill) {
                                    <span class="chip">{{ skill }}</span>
                                  }
                                </div>
                              }
                            </div>
                            <time>{{ monthYear(item.startDate) }} – {{ item.currentJob ? 'sekarang' : monthYear(item.endDate) }}</time>
                          </article>
                        }
                      </div>
                    } @else {
                      <p class="muted">{{ profile.profileDetails?.noExperience ? 'Belum memiliki pengalaman kerja.' : 'Belum ada pengalaman kerja yang ditambahkan.' }}</p>
                    }
                  </section>
                  <section id="organizations" class="profile-section">
                    <div class="section-title"><h2>Pengalaman Organisasi</h2><button class="btn btn-ghost btn-sm" (click)="openDrawer('organizations')"><app-icon [name]="organizations.length ? 'edit' : 'plus'" [size]="16"></app-icon> {{ organizations.length ? 'Ubah' : 'Tambah' }}</button></div>
                    @if (organizations.length) {
                      <div class="timeline">
                        @for (item of organizations; track item) {
                          <article class="timeline-item">
                            <span class="timeline-mark"><app-icon name="users"></app-icon></span>
                            <div>
                              <h3>{{ item.name }}</h3>
                              <p class="org">{{ joinParts(item.role, item.level, item.type) }}</p>
                              @if (item.description) {
                                <p class="desc">{{ item.description }}</p>
                              }
                            </div>
                            <time>{{ organizationPeriod(item) }}</time>
                          </article>
                        }
                      </div>
                    } @else {
                      <p class="muted">Belum ada pengalaman organisasi.</p>
                    }
                  </section>
                  <section id="education" class="profile-section">
                    <div class="section-title"><h2>Pendidikan</h2><button class="btn btn-ghost btn-sm" (click)="openDrawer('education')"><app-icon name="plus" [size]="16"></app-icon> Tambah</button></div>
                    @if (formalEducations.length) {
                      <div class="timeline">
                        @for (item of formalEducations; track item) {
                          <article class="timeline-item">
                            <span class="timeline-mark"><app-icon name="grad"></app-icon></span>
                            <div>
                              <h3>{{ item.institution }} <button class="icon-btn" (click)="openEducationDrawer('education', item)" [attr.aria-label]="'Ubah ' + item.institution"><app-icon name="edit" [size]="15"></app-icon></button></h3>
                              <p class="org">{{ joinParts(item.level, item.major) }}</p>
                              @if (item.ipk) {
                                <p class="desc">IPK {{ item.ipk }}</p>
                              }
                              @if (item.description) {
                                <p class="desc">{{ item.description }}</p>
                              }
                            </div>
                            <time>{{ item.startYear || '-' }} – {{ item.endYear || 'sekarang' }}</time>
                          </article>
                        }
                      </div>
                    } @else {
                      <p class="muted">Belum ada pendidikan formal yang ditambahkan.</p>
                    }
                    @if (educationDocuments.length || profile.cvOriginalName) {
                      <div class="doc-head">
                        <p class="subhead">Dokumen Pendukung</p>
                        <p class="doc-source-note">CV beserta dokumen dari bagian Pendidikan, Pelatihan, dan Kemampuan bahasa. Klik ikon pensil untuk mengganti file.</p>
                      </div>
                      <div class="doc-list">
                        <div class="doc doc-row">
                          <button type="button" class="doc-main" (click)="downloadCv()" [disabled]="!profile.cvOriginalName" aria-label="Unduh CV">
                            <app-icon name="file"></app-icon>
                            <span><strong>CV (Curriculum Vitae)</strong><small>{{ profile.cvOriginalName || 'Belum diunggah' }}</small></span>
                            @if (profile.cvOriginalName) { <app-icon name="download" [size]="16"></app-icon> }
                          </button>
                          <button type="button" class="icon-btn" (click)="previewCv()" [disabled]="!profile.cvOriginalName" aria-label="Lihat CV" title="Lihat"><app-icon name="eye" [size]="16"></app-icon></button>
                          <button type="button" class="icon-btn" (click)="openDrawer('cv')" aria-label="Ganti CV" title="Ganti file"><app-icon name="edit" [size]="16"></app-icon></button>
                        </div>
                        @for (doc of educationDocuments; track doc.key) {
                          <div class="doc doc-row">
                            <button type="button" class="doc-main" (click)="downloadSupportingDocument(doc.key, doc.originalName)" [attr.aria-label]="'Unduh ' + supportingDocumentLabel(doc.key)">
                              <app-icon name="file"></app-icon>
                              <span><strong>{{ supportingDocumentLabel(doc.key) }}</strong><small>{{ supportingDocumentSource(doc.key) }} · {{ doc.originalName }}</small></span>
                              <app-icon name="download" [size]="16"></app-icon>
                            </button>
                            <button type="button" class="icon-btn" (click)="previewSupportingDocument(doc.key, doc.originalName)" [attr.aria-label]="'Lihat ' + supportingDocumentLabel(doc.key)" title="Lihat"><app-icon name="eye" [size]="16"></app-icon></button>
                            <button type="button" class="icon-btn" (click)="editSupportingDocument(doc.key)" [attr.aria-label]="'Ganti ' + supportingDocumentLabel(doc.key)" title="Ganti file"><app-icon name="edit" [size]="16"></app-icon></button>
                          </div>
                        }
                      </div>
                    }
                  </section>
                  <section id="training" class="profile-section">
                    <div class="section-title"><h2>Pelatihan</h2><button class="btn btn-ghost btn-sm" (click)="openDrawer('training')"><app-icon name="plus" [size]="16"></app-icon> Tambah</button></div>
                    @if (informalEducations.length) {
                      <div class="timeline">
                        @for (item of informalEducations; track item) {
                          <article class="timeline-item">
                            <span class="timeline-mark"><app-icon name="award"></app-icon></span>
                            <div>
                              <h3>{{ item.major || item.level }} <button class="icon-btn" (click)="openEducationDrawer('training', item)" [attr.aria-label]="'Ubah ' + (item.major || item.level)"><app-icon name="edit" [size]="15"></app-icon></button></h3>
                              <p class="org">{{ joinParts(item.level, item.institution) }}</p>
                              @if (item.description && item.description.trim() !== '-') {
                                <p class="desc">{{ item.description }}</p>
                              }
                              @if (trainingCertificate(item); as doc) {
                                <button type="button" class="link doc-link" (click)="downloadSupportingDocument(doc.key, doc.originalName)">Lihat sertifikat <app-icon name="download" [size]="14"></app-icon></button>
                              }
                            </div>
                            <time>{{ item.startYear || '-' }}</time>
                          </article>
                        }
                      </div>
                    } @else {
                      <p class="muted">{{ profile.profileDetails?.noTraining ? 'Tidak memiliki pelatihan.' : 'Belum ada pelatihan.' }}</p>
                    }
                  </section>
                  <section id="certification" class="profile-section">
                    <div class="section-title"><h2>Sertifikasi</h2><button class="btn btn-ghost btn-sm" (click)="openDrawer('certification')"><app-icon name="plus" [size]="16"></app-icon> Tambah</button></div>
                    @if (certifications.length) {
                      <div class="timeline">
                        @for (item of certifications; track item; let i = $index) {
                          <article class="timeline-item">
                            <span class="timeline-mark"><app-icon name="award"></app-icon></span>
                            <div>
                              <h3>{{ item.name }} <button class="icon-btn" (click)="openDrawer('certification', i)" [attr.aria-label]="'Ubah ' + item.name"><app-icon name="edit" [size]="15"></app-icon></button></h3>
                              <p class="org">{{ joinParts(item.issuingOrganization, item.credentialId ? 'No. ' + item.credentialId : '') }}</p>
                              <p class="desc">{{ certificationDates(item.issueDate, item.expiryDate) }}</p>
                              @if (certificateDocument(item); as doc) {
                                <button type="button" class="link" style="font-size: 14px; margin-top: 6px; border: 0; background: none; padding: 0; cursor: pointer" (click)="downloadSupportingDocument(doc.key, doc.originalName)">Lihat sertifikat <app-icon name="download" [size]="14"></app-icon></button>
                              }
                              @if (item.credentialUrl) {
                                <a class="link" style="font-size: 14px; margin-top: 6px" [href]="item.credentialUrl" target="_blank" rel="noopener noreferrer">Lihat sertifikat <app-icon name="arrow-up-right" [size]="14"></app-icon></a>
                              }
                            </div>
                          </article>
                        }
                      </div>
                    } @else {
                      <p class="muted">{{ profile.profileDetails?.noCertification ? 'Tidak memiliki sertifikasi.' : 'Belum ada sertifikasi.' }}</p>
                    }
                  </section>
                  <section id="achievements" class="profile-section">
                    <div class="section-title"><h2>My Achievements</h2><button class="btn btn-ghost btn-sm" (click)="openDrawer('achievements')"><app-icon name="edit" [size]="16"></app-icon> {{ projects.length || awards.length ? 'Ubah' : 'Tambah' }}</button></div>
                    @if (projects.length || awards.length) {
                      <div class="timeline">
                        @for (item of projects; track item) {
                          <article class="timeline-item">
                            <span class="timeline-mark"><app-icon name="folder"></app-icon></span>
                            <div>
                              <h3>{{ item.name }}</h3>
                              <p class="org">{{ joinParts(item.category, item.role, item.organization) }}</p>
                              @if (item.startDate || item.endDate) {
                                <p class="desc">{{ achievementDates(item.startDate, item.endDate) }}</p>
                              }
                              @if (item.description) {
                                <p class="desc">{{ item.description }}</p>
                              }
                              @if (achievementDocument('project', item); as doc) {
                                <button type="button" class="link" style="font-size: 14px; margin-top: 6px; border: 0; background: none; padding: 0; cursor: pointer" (click)="downloadSupportingDocument(doc.key, doc.originalName)">Lihat lampiran <app-icon name="download" [size]="14"></app-icon></button>
                              }
                            </div>
                          </article>
                        }
                        @for (item of awards; track item) {
                          <article class="timeline-item">
                            <span class="timeline-mark"><app-icon name="award"></app-icon></span>
                            <div>
                              <h3>{{ item.name }}</h3>
                              <p class="org">{{ joinParts(item.category, item.level, item.institution) }}</p>
                              @if (item.achievementDate) {
                                <p class="desc">{{ achievementDates(item.achievementDate, '') }}</p>
                              }
                              @if (item.description) {
                                <p class="desc">{{ item.description }}</p>
                              }
                              @if (achievementDocument('award', item); as doc) {
                                <button type="button" class="link" style="font-size: 14px; margin-top: 6px; border: 0; background: none; padding: 0; cursor: pointer" (click)="downloadSupportingDocument(doc.key, doc.originalName)">Lihat bukti <app-icon name="download" [size]="14"></app-icon></button>
                              }
                            </div>
                          </article>
                        }
                      </div>
                    } @else {
                      <p class="muted">Belum ada proyek atau penghargaan.</p>
                    }
                  </section>
                  <section id="additional" class="profile-section">
                    <div class="section-title"><h2>Informasi Tambahan</h2><button class="btn btn-ghost btn-sm" (click)="openDrawer('additional')"><app-icon name="edit" [size]="16"></app-icon> Ubah</button></div>
                    <dl class="facts two">
                      <div><dt>Ekspektasi gaji per bulan</dt><dd>{{ salaryRange(profile.expectedSalary, profile.profileDetails?.expectedSalaryMax) }}</dd></div>
                      <div><dt>Fungsi yang diminati</dt><dd>{{ profile.jobInterests.join(', ') || '-' }}</dd></div>
                      <div><dt>Lokasi kerja yang diminati</dt><dd>{{ profile.preferredLocations.join(', ') || '-' }}</dd></div>
                      <div><dt>Kemampuan bahasa</dt><dd>{{ languageSummary }}</dd></div>
                      <div><dt>LinkedIn</dt><dd>{{ profile.profileDetails?.linkedinUrl || '-' }}</dd></div>
                      <div><dt>Media sosial</dt><dd>@for (item of socials; track item) {
                      <span class="line">{{ item }}</span>
                      }@if (!socials.length) {
                      -
                    }</dd></div>
                  </dl>
                </section>
              </section>
              <section id="my-applications" class="profile-card profile-section">
                <div class="section-title"><h2>Lamaran Saya</h2><a class="btn btn-secondary btn-sm" routerLink="/open-positions">Cari lowongan</a></div>
                @if (applications.length) {
                  <div class="app-list">
                    @for (app of visibleApplications; track app) {
                      <article class="app">
                        <div>
                          <h3>{{ app.jobTitle }}</h3>
                          <p class="when">Dilamar {{ fmt.fullDate(app.appliedAt) }}</p>
                        </div>
                        <div class="app-actions">
                          <button type="button" class="btn btn-ghost btn-sm" (click)="openApplicationHistory(app)"><app-icon name="history" [size]="16"></app-icon> Riwayat</button>
                          @if (canWithdraw(app)) {
                            <button type="button" class="btn btn-danger btn-sm" (click)="withdrawTarget = app">Tarik lamaran</button>
                          }
                        </div>
                        @if (app.status !== 'WITHDRAWN') {
                          <!-- Kandidat hanya melihat status Submitted; tahap internal rekrutmen tidak ditampilkan. -->
                          <div class="stage-track submitted-only" aria-label="Status lamaran: Submitted">
                            <div class="current"><i></i><span><app-icon name="check" [size]="14"></app-icon> Submitted · lamaran terkirim</span></div>
                          </div>
                        } @else {
                          <p class="app-ended"><app-icon name="info" [size]="16"></app-icon>Anda telah menarik lamaran ini.</p>
                        }
                      </article>
                    }
                  </div>
                } @else {
                  <div class="empty"><strong>Belum ada lamaran</strong>Lihat lowongan yang sedang dibuka dan lamar dengan profil ini.</div>
                }
                @if (applications.length > applicationPreview) {
                  <button type="button" class="btn btn-ghost btn-sm show-more" (click)="showAllApplications = !showAllApplications"
                    [attr.aria-expanded]="showAllApplications">
                    {{ showAllApplications ? 'Tampilkan lebih sedikit' : 'Lihat semua lamaran (' + applications.length + ')' }}
                    <app-icon [name]="showAllApplications ? 'chevron-up' : 'chevron-down'" [size]="16"></app-icon>
                  </button>
                }
                <div class="app-interviews">
                  <h3 class="subhead">Jadwal Interview</h3>
                  @if (interviews.length) {
                    <div>
                      @for (item of interviews; track item) {
                        <article class="interview-item">
                          <div style="display: flex; justify-content: space-between; gap: 8px; align-items: flex-start">
                            <strong>{{ item.jobTitle || 'Interview Talent Pool' }}</strong>
                            <span class="tag" [ngClass]="'tag-' + fmt.tone(item.status)">{{ fmt.label(item.status) }}</span>
                          </div>
                          <p><app-icon name="clock" [size]="15"></app-icon>{{ fmt.fullDate(item.scheduledAt) }}, {{ fmt.time(item.scheduledAt) }} · {{ item.durationMinutes }} menit</p>
                          <p><app-icon [name]="item.mode === 'ONLINE' ? 'video' : item.mode === 'PHONE' ? 'phone' : 'pin'" [size]="15"></app-icon>{{ item.locationOrLink || fmt.label(item.mode) }}</p>
                        </article>
                      }
                    </div>
                  } @else {
                    <p class="muted" style="font-size: 14px">Belum ada jadwal interview.</p>
                  }
                </div>
              </section>
            </div>
            <aside class="profile-side">
              <section class="side-card">
                <h2>Data pribadi <button class="btn btn-ghost btn-sm" (click)="openDrawer('personal')" aria-label="Ubah data pribadi"><app-icon name="edit" [size]="16"></app-icon></button></h2>
                <app-talent-profile-details [profile]="profile" [showAdditionalInformation]="false" [showEducationInformation]="false"></app-talent-profile-details>
              </section>
            </aside>
          </div>
        </div>
      </main>
      @if (applicationHistoryOpen) {
        <div class="drawer-backdrop" (click)="closeApplicationHistoryOnBackdrop($event)">
          <aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="history-title">
            <header class="drawer-head">
              <div>
                <h2 id="history-title">{{ selectedApplication?.jobTitle || 'Riwayat Lamaran' }}</h2>
                <p>Riwayat proses rekrutmen untuk lowongan ini.</p>
              </div>
              <button class="icon-btn" (click)="closeApplicationHistory()" aria-label="Tutup"><app-icon name="x"></app-icon></button>
            </header>
            <div class="drawer-body">
              @if (applicationHistoryLoading) {
                <p class="muted">Memuat riwayat…</p>
              }
              @if (!applicationHistoryLoading && applicationHistory.length) {
                <div class="timeline">
                  @for (item of applicationHistory; track item) {
                    <article class="timeline-item">
                      <span class="timeline-mark"><app-icon name="check" [size]="16"></app-icon></span>
                      <div>
                        <h3>{{ historyTitle(item) }}</h3>
                        <p class="desc">{{ historyDescription(item) }}</p>
                      </div>
                      <time>{{ fmt.fullDate(item.changedAt) }}</time>
                    </article>
                  }
                </div>
              }
              @if (!applicationHistoryLoading && !applicationHistory.length) {
                <p class="muted">Belum ada riwayat proses.</p>
              }
            </div>
          </aside>
        </div>
      }
      @if (passwordDialogOpen) {
        <app-change-password-dialog [email]="profile.email" [fullName]="profile.fullName" (closed)="passwordDialogOpen = false"></app-change-password-dialog>
      }
      @if (withdrawTarget) {
        <div class="modal-backdrop" (click)="$event.target === $event.currentTarget && !withdrawing && (withdrawTarget = null)">
          <section class="modal confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="withdraw-title" aria-describedby="withdraw-desc">
            <div class="modal-body confirm-body">
              <span class="confirm-icon"><app-icon name="alert" [size]="22"></app-icon></span>
              <h2 id="withdraw-title">Tarik lamaran?</h2>
              <p id="withdraw-desc">Apakah Anda yakin ingin menarik lamaran untuk posisi <strong>{{ withdrawTarget.jobTitle }}</strong>? Lamaran yang sudah ditarik tidak dapat dikembalikan, dan posisi ini tidak dapat dilamar lagi.</p>
              @if (withdrawError) {
                <div class="alert alert-error" role="alert"><app-icon name="alert"></app-icon><span>{{ withdrawError }}</span></div>
              }
            </div>
            <footer class="modal-foot">
              <span></span>
              <div class="button-row">
                <button type="button" class="btn btn-secondary" (click)="withdrawTarget = null" [disabled]="withdrawing">Batal</button>
                <button type="button" class="btn btn-danger" (click)="confirmWithdraw()" [disabled]="withdrawing">{{ withdrawing ? 'Menarik…' : 'Ya, tarik lamaran' }}</button>
              </div>
            </footer>
          </section>
        </div>
      }
      @if (drawerOpen) {
        <div class="drawer-backdrop" (click)="backdropClose($event)">
          <aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
            <header class="drawer-head">
              <div>
                <h2 id="drawer-title">{{ drawerTitle }}</h2>
                <p>Perubahan langsung terlihat oleh tim rekrutmen.</p>
              </div>
              <button class="icon-btn" (click)="cancelDrawer()" aria-label="Tutup"><app-icon name="x"></app-icon></button>
            </header>
            <div class="drawer-body">
              @if (drawerError) {
                <p class="alert alert-error" role="alert" style="margin-bottom: 16px"><app-icon name="alert"></app-icon><span>{{ drawerError }}</span></p>
              }
              @if (drawerSection === 'header') {
                <div class="form-stack">
                  <div class="photo-edit">
                    @if (profilePicturePreview || profilePictureUrl) {
                      <button type="button" class="avatar avatar-lg avatar-btn" (click)="photoPreviewOpen = true" aria-label="Lihat foto profil" title="Lihat foto">
                        <img [src]="profilePicturePreview || profilePictureUrl" alt="">
                        <span class="avatar-zoom"><app-icon name="search" [size]="16"></app-icon></span>
                      </button>
                    } @else {
                      <span class="avatar avatar-lg">{{ fmt.initials(profile.fullName) }}</span>
                    }
                    <div>
                      <strong>Foto profil</strong>
                      <p>JPG atau PNG, maksimal 10 MB. Setelah dipilih, foto bisa dipotong dan diatur posisinya.</p>
                      <div class="button-row">
                        <label class="btn btn-secondary btn-sm">
                          {{ profilePicturePreview || profilePictureUrl ? 'Ganti foto' : 'Pilih foto' }}
                          <input type="file" accept=".jpg,.jpeg,.png,image/jpeg,image/png" (change)="onProfilePictureSelected($event)" hidden>
                        </label>
                        @if (profilePicturePreview || profilePictureUrl) {
                          <button type="button" class="btn btn-ghost btn-sm" (click)="photoPreviewOpen = true"><app-icon name="eye" [size]="16"></app-icon> Lihat foto</button>
                        }
                      </div>
                      @if (profilePictureFile) {
                        <small class="field-hint" style="display: block; margin-top: 6px">Foto baru siap disimpan.</small>
                      }
                    </div>
                  </div>
                  <label class="field">Nama lengkap <span class="req" aria-hidden="true">*</span><input [(ngModel)]="profile.fullName"></label>
                  <label class="field">Email<input [ngModel]="profile.email" disabled><small>Email dipakai untuk masuk dan tidak dapat diubah.</small></label>
                  <label class="field">Nomor WhatsApp <span class="req" aria-hidden="true">*</span><input type="tel" [(ngModel)]="profile.phone"></label>
                </div>
              }
              @if (drawerSection === 'personal') {
                <div class="form-stack">
                  <label class="field">Jenis kelamin<app-choice-field [options]="options.genders" [allowOther]="false" label="Jenis kelamin" [value]="profile.profileDetails?.gender" (valueChange)="setDetail('gender', $event)"></app-choice-field></label>
                  <label class="field">Agama<app-choice-field [options]="options.religions" [allowOther]="false" label="Agama" [(value)]="profile.religion"></app-choice-field></label>
                  <label class="field">Alamat KTP<textarea rows="3" [(ngModel)]="profile.citizenIdAddress" [wordLimit]="40" placeholder="Nama jalan, nomor rumah, RT/RW"></textarea></label>
                  <app-postal-region-field codeLabel="Kode pos KTP" regionLabel="Kelurahan, kecamatan, kota"
                    [postalCode]="profile.profileDetails?.postalCode" [region]="profile.profileDetails?.region"
                  (postalCodeChange)="setDetail('postalCode', $event)" (regionChange)="setDetail('region', $event)"></app-postal-region-field>
                  <label class="check"><input type="checkbox" [(ngModel)]="profile.sameAsCitizenIdAddress"> Alamat domisili sama dengan alamat KTP</label>
                  @if (!profile.sameAsCitizenIdAddress) {
                    <label class="field">Alamat domisili <span class="req" aria-hidden="true">*</span><textarea rows="3" [(ngModel)]="profile.residentialAddress" [wordLimit]="40"></textarea></label>
                  }
                  @if (!profile.sameAsCitizenIdAddress) {
                    <app-postal-region-field codeLabel="Kode pos domisili" regionLabel="Kelurahan, kecamatan, kota domisili"
                      [postalCode]="profile.profileDetails?.residentialPostalCode" [region]="profile.profileDetails?.residentialRegion"
                    (postalCodeChange)="setDetail('residentialPostalCode', $event)" (regionChange)="setDetail('residentialRegion', $event)"></app-postal-region-field>
                  }
                  <label class="field">Tahu Sarinah dari<app-choice-field [options]="options.sources" label="Sumber" [(value)]="profile.source"></app-choice-field></label>
                </div>
              }
              @if (drawerSection === 'interest') {
                <div class="form-stack">
                  <label class="field">Fungsi yang diminati <span class="req" aria-hidden="true">*</span><app-tag-select [options]="options.functions" label="Fungsi" [limit]="3" [(value)]="profile.jobInterests"></app-tag-select><small>Pilih maksimal 3 fungsi.</small></label>
                </div>
              }
              @if (drawerSection === 'cv') {
                <div class="form-stack">
                  <div class="doc-help">
                    <p>Unggah CV terbaru Anda. CV ini yang dibaca recruiter dan dikirim bersama setiap lamaran. Pastikan CV memuat:</p>
                    <ul>
                      <li>Data diri dan kontak yang aktif</li>
                      <li>Riwayat pendidikan</li>
                      <li>Pengalaman kerja beserta tugas dan pencapaian</li>
                      <li>Keahlian, pelatihan, atau sertifikasi</li>
                    </ul>
                  </div>
                  <app-doc-file label="CV" [required]="true" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" hint="PDF, JPG, atau PNG · maksimal 10 MB"
                    [name]="cvFile?.name || (cvRemoved ? '' : profile.cvOriginalName || '')" [pending]="!!cvFile"
                    (pick)="selectCv($event)" (preview)="previewCv()" (remove)="cvFile ? (cvFile = null) : (cvRemoved = true)"></app-doc-file>
                  <small class="field-hint">Untuk mengganti CV, hapus file lama lalu pilih file baru. Format PDF disarankan agar tampilan tidak berubah.</small>
                </div>
              }
              @if (drawerSection === 'about') {
                <div class="form-stack">
                  <label class="field">Tentang saya<textarea rows="10" [(ngModel)]="profile.about" [wordLimit]="150" placeholder="Tulis ringkasan singkat tentang pengalaman dan tujuan karier Anda agar recruiter cepat memahami profil Anda." maxlength="500"></textarea><small>{{ (profile.about || '').length }} / 500 karakter</small></label>
                </div>
              }
              @if (drawerSection === 'experience' && editExperience) {
                <div class="form-stack">
                  <label class="field">Posisi <span class="req" aria-hidden="true">*</span><input [(ngModel)]="editExperience.position"></label>
                  <label class="field">Perusahaan <span class="req" aria-hidden="true">*</span><input [(ngModel)]="editExperience.companyName"></label>
                  <div class="form-grid">
                    <label class="field">Status kepegawaian <span class="req" aria-hidden="true">*</span><app-choice-field [options]="options.employmentTypes" [allowOther]="false" label="Status kepegawaian" [(value)]="expDetails.employmentType"></app-choice-field></label>
                    <label class="field">Industri <span class="req" aria-hidden="true">*</span><app-choice-field [options]="options.industries" label="Industri" [(value)]="expDetails.industry"></app-choice-field></label>
                  </div>
                  <fieldset class="period">
                    <legend>Periode kerja</legend>
                    <label class="switch-row"><input type="checkbox" class="switch" role="switch" [(ngModel)]="editExperience.currentJob" (ngModelChange)="$event && (editExperience.endDate = null)"> Saya masih bekerja di sini</label>
                    <div class="form-grid">
                      <label class="field">Mulai bekerja <span class="req" aria-hidden="true">*</span><input type="month" [ngModel]="editExperience.startDate?.slice(0, 7)" (ngModelChange)="editExperience.startDate = $event ? $event + '-01' : ''" [max]="thisMonth"></label>
                      @if (editExperience.currentJob) {
                        <div class="field">Selesai bekerja<span class="period-now">Sekarang (masih bekerja)</span></div>
                      } @else {
                        <label class="field">Selesai bekerja <span class="req" aria-hidden="true">*</span><input type="month" [ngModel]="editExperience.endDate?.slice(0, 7)" (ngModelChange)="editExperience.endDate = $event ? $event + '-01' : null" [min]="editExperience.startDate?.slice(0, 7) || null" [max]="thisMonth"></label>
                      }
                    </div>
                  </fieldset>
                  <label class="field">Tugas dan pencapaian <span class="req" aria-hidden="true">*</span><textarea rows="5" [(ngModel)]="editExperience.description" [wordLimit]="120"></textarea></label>
                  <label class="field">Keahlian <span class="req" aria-hidden="true">*</span><app-tag-select [options]="options.skills" label="Keahlian" [(value)]="expDetails.skills"></app-tag-select></label>
                  <label class="field">Tools <span class="req" aria-hidden="true">*</span><app-tag-select [options]="options.tools" label="Tools" [(value)]="expDetails.tools"></app-tag-select></label>
                  @if (!editExperience.currentJob) {
                    <label class="field">Alasan berhenti <span class="req" aria-hidden="true">*</span><textarea rows="2" [(ngModel)]="expDetails.resignReason" [wordLimit]="50"></textarea></label>
                  }
                </div>
              }
              @if (drawerSection === 'education' && editEducation) {
                <div class="form-stack">
                  <label class="field">Institusi <span class="req" aria-hidden="true">*</span><app-search-select source="campus" [popular]="options.institutions" label="Institusi" placeholder="Ketik nama kampus, mis. Universitas Indonesia" [(value)]="editEducation.institution"></app-search-select></label>
                  <label class="field">Jurusan <span class="req" aria-hidden="true">*</span><app-search-select source="major" [popular]="options.majors" label="Jurusan" placeholder="Ketik nama jurusan / program studi" [(value)]="editEducation.major"></app-search-select></label>
                  <div class="form-grid">
                    <label class="field">Jenjang <span class="req" aria-hidden="true">*</span><app-choice-field [options]="educationLevelOptions" [allowOther]="false" label="Jenjang" [(value)]="editEducation.level"></app-choice-field></label>
                    <label class="field">IPK / nilai akhir <span class="req" aria-hidden="true">*</span><input [(ngModel)]="editEducation.ipk" inputmode="decimal" placeholder="Contoh: 3.50"></label>
                  </div>
                  <div class="form-grid">
                    <label class="field">Tahun mulai <span class="req" aria-hidden="true">*</span>
                      <select [(ngModel)]="editEducation.startYear" name="eduStartYear">
                        <option [ngValue]="null">Pilih tahun</option>
                        @for (y of yearOptions; track y) { <option [ngValue]="y">{{ y }}</option> }
                      </select>
                    </label>
                    <label class="field">Tahun selesai <span class="req" aria-hidden="true">*</span>
                      <select [(ngModel)]="editEducation.endYear" name="eduEndYear">
                        <option [ngValue]="null">Pilih tahun</option>
                        @for (y of yearOptions; track y) { <option [ngValue]="y" [disabled]="!!editEducation.startYear && y < editEducation.startYear">{{ y }}</option> }
                      </select>
                    </label>
                  </div>
                  <app-doc-file label="Ijazah" [required]="true" [name]="documentName(educationDocKey('diploma'))" [pending]="isPendingDoc(educationDocKey('diploma'))" (pick)="selectDocument($event, educationDocKey('diploma'))" (preview)="previewDocument(educationDocKey('diploma'))" (remove)="removeDocument(educationDocKey('diploma'))"></app-doc-file>
                  <app-doc-file label="Transkrip nilai" [required]="true" [name]="documentName(educationDocKey('transcript'))" [pending]="isPendingDoc(educationDocKey('transcript'))" (pick)="selectDocument($event, educationDocKey('transcript'))" (preview)="previewDocument(educationDocKey('transcript'))" (remove)="removeDocument(educationDocKey('transcript'))"></app-doc-file>
                </div>
              }
              @if (drawerSection === 'training' && editEducation) {
                <div class="form-stack">
                  <label class="field">Jenis <span class="req" aria-hidden="true">*</span><app-choice-field [options]="trainingKindOptions" [allowOther]="false" label="Jenis" [(value)]="editEducation.level"></app-choice-field></label>
                  <label class="field">Nama pelatihan <span class="req" aria-hidden="true">*</span><input [(ngModel)]="editEducation.major"></label>
                  <label class="field">Penyelenggara <span class="req" aria-hidden="true">*</span><input [(ngModel)]="editEducation.institution"></label>
                  <label class="field">Tahun pelatihan <span class="req" aria-hidden="true">*</span>
                    <select [ngModel]="editEducation.startYear" (ngModelChange)="editEducation.startYear = $event; editEducation.endYear = $event" name="trainingYear">
                      <option [ngValue]="null">Pilih tahun</option>
                      @for (y of yearOptions; track y) { <option [ngValue]="y">{{ y }}</option> }
                    </select>
                  </label>
                  <app-doc-file label="Upload sertifikat pelatihan" [optional]="true" [name]="documentName(educationDocKey('certificate'))" [pending]="isPendingDoc(educationDocKey('certificate'))" (pick)="selectDocument($event, educationDocKey('certificate'))" (preview)="previewDocument(educationDocKey('certificate'))" (remove)="removeDocument(educationDocKey('certificate'))"></app-doc-file>
                  <label class="field">Keterangan<textarea [(ngModel)]="editEducation.description" [wordLimit]="80"></textarea></label>
                </div>
              }
              @if (drawerSection === 'certification' && editCert) {
                <div class="form-stack">
                  <label class="field">Nama sertifikasi <span class="req" aria-hidden="true">*</span><input [(ngModel)]="editCert.name"></label>
                  <label class="field">Nomor sertifikat <span class="req" aria-hidden="true">*</span><input [(ngModel)]="editCert.credentialId"></label>
                  <label class="field">Penyelenggara / institusi yang mengeluarkan <span class="req" aria-hidden="true">*</span><input [(ngModel)]="editCert.issuingOrganization"></label>
                  <div class="form-grid">
                    <label class="field">Masa berlaku: mulai <span class="req" aria-hidden="true">*</span><input type="date" [(ngModel)]="editCert.issueDate"></label>
                    <label class="field">Masa berlaku: sampai <span class="req" aria-hidden="true">*</span><input type="date" [(ngModel)]="editCert.expiryDate"></label>
                  </div>
                  <app-doc-file label="Upload sertifikat" [required]="true" [name]="documentName(certDocKey())" [pending]="isPendingDoc(certDocKey())" (pick)="selectDocument($event, certDocKey())" (preview)="previewDocument(certDocKey())" (remove)="removeDocument(certDocKey())"></app-doc-file>
                </div>
              }
              @if (drawerSection === 'organizations') {
                <div class="form-stack">
                  <app-organizations-editor [details]="achievementDetails" [today]="today"></app-organizations-editor>
                </div>
              }
              @if (drawerSection === 'achievements') {
                <div class="form-stack">
                  <app-achievements-editor [details]="achievementDetails" [today]="today" [docName]="documentNameFn" [docPending]="docPendingFn" (attach)="selectDocument($event.event, $event.key)" (previewDoc)="previewDocument($event)" (removeDoc)="removeDocument($event)" (dropDocs)="dropPendingUploads($event)"></app-achievements-editor>
                </div>
              }
              @if (drawerSection === 'additional') {
                <div class="form-stack">
                  <fieldset class="field-group">
                    <legend>Ekspektasi gaji per bulan</legend>
                    <div class="form-grid">
                      <label class="field">Minimum <span class="req" aria-hidden="true">*</span><input type="number" min="0" step="1" [(ngModel)]="profile.expectedSalary" placeholder="Contoh: 8000000"></label>
                      <label class="field">Maksimum <span class="req" aria-hidden="true">*</span><input type="number" [min]="profile.expectedSalary || 0" step="1" [ngModel]="profile.profileDetails?.expectedSalaryMax" (ngModelChange)="setSalaryMax($event)" placeholder="Contoh: 10000000"></label>
                    </div>
                  </fieldset>
                  <label class="field">Lokasi kerja yang diminati <span class="req" aria-hidden="true">*</span><app-tag-select [options]="options.locations" label="Lokasi" [limit]="3" [(value)]="profile.preferredLocations"></app-tag-select></label>
                  <fieldset class="field-group language-edit">
                    <legend>Bahasa</legend>
                    <label class="check"><input type="checkbox" [ngModel]="profile.profileDetails?.noLanguage" (ngModelChange)="toggleNoLanguage($event)"> Saya tidak memiliki keahlian berbahasa</label>
                    @if (!profile.profileDetails?.noLanguage) {
                      @for (language of languageSkills; track language; let i = $index) {
                        <article class="repeat">
                          <div class="repeat-head">
                            <strong>Bahasa {{ i + 1 }}</strong>
                            @if (languageSkills.length > 1) {
                              <button type="button" class="btn btn-ghost btn-sm" (click)="removeLanguage(i)"><app-icon name="trash" [size]="16"></app-icon> Hapus</button>
                            }
                          </div>
                          <div class="form-grid">
                            <label class="field">Bahasa <span class="req" aria-hidden="true">*</span><app-choice-field [options]="options.languages" label="Bahasa" [(value)]="language.name"></app-choice-field></label>
                            <label class="field">Tingkat penguasaan <span class="req" aria-hidden="true">*</span><app-choice-field [options]="options.proficiency" [allowOther]="false" label="Tingkat" [(value)]="language.proficiency"></app-choice-field></label>
                            <label class="check span-2"><input type="checkbox" [ngModel]="hasLanguageCertificate(language)" (ngModelChange)="setLanguageCertificate(language, $event)"> Saya memiliki sertifikat bahasa ini</label>
                            @if (hasLanguageCertificate(language)) {
                              <app-doc-file class="span-2" label="Sertifikat bahasa" [required]="true" [name]="documentName(languageDocKey(language))" [pending]="isPendingDoc(languageDocKey(language))" (pick)="selectDocument($event, languageDocKey(language))" (preview)="previewDocument(languageDocKey(language))" (remove)="removeDocument(languageDocKey(language))"></app-doc-file>
                            }
                          </div>
                        </article>
                      }
                      <button type="button" class="btn btn-secondary add-row" (click)="addLanguage()"><app-icon name="plus" [size]="16"></app-icon> Tambah bahasa</button>
                    }
                  </fieldset>
                  <label class="field">LinkedIn<input [ngModel]="profile.profileDetails?.linkedinUrl || ''" (ngModelChange)="setLinkedInUrl($event)" type="url" placeholder="https://www.linkedin.com/in/…"></label>
                  <fieldset class="field-group"><legend>Media sosial</legend><app-social-accounts-field [details]="socialDetails"></app-social-accounts-field></fieldset>
                </div>
              }
            </div>
            <footer class="drawer-foot">
              <button class="btn btn-secondary" (click)="cancelDrawer()" [disabled]="saving">Batal</button>
              <button class="btn btn-primary" (click)="saveDrawer()" [disabled]="saving">{{ saving ? 'Menyimpan…' : 'Simpan perubahan' }}</button>
            </footer>
          </aside>
        </div>
      }
      @if (filePreview) {
        <app-file-preview-dialog [preview]="filePreview" (closed)="closePreview()"></app-file-preview-dialog>
      }
      @if (cropSource) {
        <app-image-crop-dialog [file]="cropSource" (cropped)="applyCroppedPhoto($event)" (cancelled)="cropSource = null"></app-image-crop-dialog>
      }
      @if (photoPreviewOpen && (profilePicturePreview || profilePictureUrl)) {
        <div class="modal-backdrop photo-lightbox" (click)="photoPreviewOpen = false" role="dialog" aria-modal="true" aria-label="Foto profil">
          <img [src]="profilePicturePreview || profilePictureUrl" alt="Foto profil" (click)="$event.stopPropagation()">
          <button type="button" class="icon-btn photo-lightbox-close" (click)="photoPreviewOpen = false" aria-label="Tutup"><app-icon name="x"></app-icon></button>
        </div>
      }
    </div>
    } @else {
      <div class="full-loading">Memuat profil…</div>
    }
    
    `
})
export class CandidatePortalComponent implements OnInit {
  profile!: CandidateProfile;
  applications: JobApplication[] = [];
  activities: any[] = [];
  interviews: any[] = [];
  drawerOpen = false;
  drawerSection: DrawerSection | null = null;
  drawerIndex: number | null = null;
  snapshot: CandidateProfile | null = null;
  editExperience: WorkExperienceItem | null = null;
  editEducation: EducationItem | null = null;
  editCert: TrainingCertification | null = null;
  pendingUploads: SupportingUpload[] = [];
  profilePictureFile: File | null = null;
  profilePictureUrl: string | null = null;
  profilePicturePreview: string | null = null;
  saving = false;
  readonly fmt = FMT;
  drawerError = '';
  showAllApplications = false;
  readonly applicationPreview = 2;
  readonly trainingKinds = ['Training', 'Workshop', 'Webinar', 'Seminar'];
  readonly options = TALENT_OPTIONS;
  readonly tabs = [
    { id: 'about', label: 'Tentang' },
    { id: 'experiences', label: 'Pengalaman' },
    { id: 'organizations', label: 'Organisasi' },
    { id: 'education', label: 'Pendidikan' },
    { id: 'training', label: 'Pelatihan' },
    { id: 'certification', label: 'Sertifikasi' },
    { id: 'achievements', label: 'Pencapaian' },
    { id: 'additional', label: 'Info Tambahan' },
  ];
  activeSection = 'about';
  private tabClickedAt = 0;
  private readonly profileSectionIds = ['about', 'experiences', 'organizations', 'education', 'training', 'certification', 'achievements', 'additional'];
  applicationSubmitted = false;
  applicationHistoryOpen = false;
  applicationHistoryLoading = false;
  applicationHistory: any[] = [];
  selectedApplication: JobApplication | null = null;

  constructor(
    public auth: TalentAuthService,
    private portal: TalentPortalService,
    private router: Router,
    private route: ActivatedRoute
  ) {
    this.applicationSubmitted = !!this.route.snapshot.queryParamMap.get('applied');
  }

  private readonly photo = inject(ProfilePhotoService);
  private readonly destroyRef = inject(DestroyRef);
  /** Bagian yang dituju dari tautan (mis. menu Lamaran saya) dan baru bisa di-scroll setelah data tampil. */
  private pendingSection: string | null = null;

  ngOnInit(): void {
    this.photo.url.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((url) => (this.profilePictureUrl = url));
    this.photo.ensure();
    if (this.applicationSubmitted) this.pendingSection = 'my-applications';
    this.route.fragment.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((fragment) => {
      if (fragment !== 'my-applications') return;
      this.pendingSection = fragment;
      this.scrollToPendingSection();
    });
    if (this.route.snapshot.queryParamMap.get('password') === '1') {
      this.passwordDialogOpen = true;
      this.router.navigate([], { queryParams: { password: null }, queryParamsHandling: 'merge', replaceUrl: true });
    }
    this.reload();
  }

  /** Scroll ke bagian tujuan begitu profil dan daftar lamaran sudah dirender. */
  private scrollToPendingSection(): void {
    if (!this.pendingSection || !this.profile || !this.applicationsLoaded) return;
    const id = this.pendingSection;
    this.pendingSection = null;
    setTimeout(() => scrollToSectionBelowHeader(id), 60);
  }

  scrollToSection(id: string): void {
    this.activeSection = id;
    this.tabClickedAt = Date.now();
    this.revealActiveTab();
    document.getElementById(id)?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  }

  @HostListener('window:scroll')
  syncActiveSection(): void {
    // Ignore scroll events caused by a tab click until its smooth scroll settles.
    if (Date.now() - this.tabClickedAt < 900) return;
    const offset = 140;
    let current = this.profileSectionIds[0];
    for (const id of this.profileSectionIds) {
      const top = document.getElementById(id)?.getBoundingClientRect().top;
      if (top != null && top - offset <= 0) current = id;
    }
    if (current !== this.activeSection) {
      this.activeSection = current;
      this.revealActiveTab();
    }
  }

  private revealActiveTab(): void {
    setTimeout(() => {
      const tab = document.querySelector('.profile-tabs button.active') as HTMLElement | null;
      const bar = tab?.parentElement;
      if (!tab || !bar || bar.scrollWidth <= bar.clientWidth) return;
      bar.scrollTo({ left: tab.offsetLeft - (bar.clientWidth - tab.offsetWidth) / 2, behavior: 'smooth' });
    });
  }

  monthYear(value: string | null | undefined): string {
    if (!value) return '-';
    const date = new Date(value);
    return isNaN(date.getTime()) ? value : date.toLocaleDateString('id-ID', { month: 'short', year: 'numeric' });
  }

  private fullDate(value: string | null | undefined): string {
    if (!value) return '';
    const date = new Date(value);
    return isNaN(date.getTime()) ? value : date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  certificationDates(issueDate: string | null | undefined, expiryDate: string | null | undefined): string {
    const issued = this.fullDate(issueDate);
    const expires = this.fullDate(expiryDate);
    return [issued && `Terbit ${issued}`, expires ? `Kedaluwarsa ${expires}` : (issued ? 'Tanpa masa berlaku' : '')]
      .filter(Boolean).join(' · ') || '-';
  }

  joinParts(...parts: Array<string | null | undefined>): string {
    return parts.map((part) => (part || '').trim()).filter(Boolean).join(', ') || '-';
  }

  salaryRange(min: number | null | undefined, max: number | null | undefined): string {
    const rupiah = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);
    if (min == null && max == null) return '-';
    if (min != null && max != null && min !== max) return `${rupiah(min)} – ${rupiah(max)}`;
    return rupiah((min ?? max) as number);
  }

  openApplicationHistory(app: JobApplication): void {
    this.selectedApplication = app;
    this.applicationHistory = [];
    this.applicationHistoryLoading = true;
    this.applicationHistoryOpen = true;

    this.portal.applicationHistory(app.id).subscribe({
      next: (items) => {
        // Kandidat hanya melihat riwayat yang ia lakukan sendiri: lamaran dikirim dan (bila ada) ditarik.
        this.applicationHistory = (items || []).filter((item: any) => item.eventType === 'APPLIED' || item.eventType === 'WITHDRAWN');
        this.applicationHistoryLoading = false;
      },
      error: () => {
        this.applicationHistory = [];
        this.applicationHistoryLoading = false;
      },
    });
  }

  closeApplicationHistory(): void {
    this.applicationHistoryOpen = false;
    this.applicationHistoryLoading = false;
    this.applicationHistory = [];
    this.selectedApplication = null;
  }

  closeApplicationHistoryOnBackdrop(event: MouseEvent): void {
    if ((event.target as HTMLElement).classList.contains('drawer-backdrop')) {
      this.closeApplicationHistory();
    }
  }

  historyTitle(item: any): string {
    if (item.eventType === 'APPLIED') return 'Lamaran dikirim';
    if (item.eventType === 'WITHDRAWN') return 'Lamaran ditarik';
    if (item.stage === 'SCREENING') return 'Masuk tahap screening';
    if (item.stage === 'ASSESSMENT') return 'Masuk tahap assessment';
    if (item.stage === 'INTERVIEW') return 'Masuk tahap interview';
    if (item.stage === 'OFFER') return 'Masuk tahap offer';
    if (item.stage === 'HIRED') return 'Proses selesai';
    if (item.stage === 'REJECTED') return 'Proses dihentikan';
    return 'Status lamaran diperbarui';
  }

  historyDescription(item: any): string {
    if (item.eventType === 'APPLIED') return 'Lamaran Anda telah diterima oleh sistem.';
    if (item.eventType === 'WITHDRAWN') return 'Anda menarik lamaran ini.';
    if (item.stage === 'SCREENING') return 'Profil dan CV sedang ditinjau oleh tim rekrutmen.';
    if (item.stage === 'ASSESSMENT') return 'Lamaran dilanjutkan ke tahap tes / assessment. Tim rekrutmen akan menghubungi Anda.';
    if (item.stage === 'INTERVIEW') return 'Lamaran dilanjutkan ke proses interview.';
    if (item.stage === 'OFFER') return 'Lamaran telah masuk ke tahap penawaran.';
    if (item.stage === 'HIRED') return 'Proses rekrutmen untuk lowongan ini telah selesai.';
    if (item.stage === 'REJECTED') return 'Lamaran tidak dilanjutkan ke tahap berikutnya.';
    return item.notes || 'Tim rekrutmen memperbarui proses lamaran Anda.';
  }

  canWithdraw(app: JobApplication): boolean {
    return app.status === 'ACTIVE' && app.stage === 'NEW_CANDIDATE';
  }

  get visibleApplications(): JobApplication[] {
    return this.showAllApplications ? this.applications : this.applications.slice(0, this.applicationPreview);
  }

  get trainingKindOptions(): string[] {
    const current = this.editEducation?.level;
    return current && !this.trainingKinds.includes(current) ? [current, ...this.trainingKinds] : this.trainingKinds;
  }

  /** Pilihan tahun (terbaru di atas) untuk pendidikan dan pelatihan. */
  readonly yearOptions: number[] = Array.from({ length: new Date().getFullYear() - 1960 + 1 }, (_, i) => new Date().getFullYear() - i);
  passwordDialogOpen = false;
  withdrawTarget: JobApplication | null = null;
  withdrawing = false;
  withdrawError = '';

  /** Dipanggil setelah kandidat menyetujui pop-up konfirmasi. */
  confirmWithdraw(): void {
    const app = this.withdrawTarget;
    if (!app || this.withdrawing) return;
    this.withdrawing = true;
    this.withdrawError = '';
    this.portal.withdraw(app.id).subscribe({
      next: (updated: any) => {
        app.status = updated.status;
        app.stage = updated.stage;
        this.withdrawing = false;
        this.withdrawTarget = null;
      },
      error: (error) => {
        this.withdrawing = false;
        this.withdrawError = apiErrorMessage(error, 'Lamaran tidak dapat ditarik.');
      },
    });
  }

  supportingDocumentLabel(key: string): string {
    if (key.startsWith('language:')) {
      const language = this.profile.profileDetails?.languageSkills.find(item => key.includes(item.key));
      return `Sertifikat ${language?.name || 'Bahasa'}`;
    }
    if (key.startsWith('certification:')) {
      const cert = this.profile.profileDetails?.trainingCertifications.find(item => item.key && key.includes(item.key));
      return `Sertifikat ${cert?.name || ''}`.trim();
    }
    const education = this.profile.educations.find(item => item.clientKey && key.includes(item.clientKey));
    if (key.endsWith(':certificate')) return `Sertifikat ${education?.major || 'pelatihan'}`.trim();
    return `${key.endsWith(':diploma') ? 'Ijazah' : 'Transkrip'} ${education?.institution || ''}`.trim();
  }

  cvFile: File | null = null;
  cvRemoved = false;

  selectCv(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] || null;
    this.drawerError = '';
    if (!file) return;
    if (!/\.(pdf|jpe?g|png)$/i.test(file.name)) { this.drawerError = 'CV harus berformat PDF, JPG, atau PNG.'; input.value = ''; return; }
    if (file.size > 10 * 1024 * 1024) { this.drawerError = 'Ukuran CV maksimal 10 MB.'; input.value = ''; return; }
    this.cvFile = file;
  }

  downloadCv(): void {
    if (!this.profile.cvOriginalName) return;
    this.portal.cv().subscribe({
      next: (blob) => this.saveBlob(blob, this.profile.cvOriginalName || 'CV.pdf'),
      error: () => window.alert(translate('CV gagal diunduh. Silakan coba lagi.')),
    });
  }

  /** Sertifikat yang diunggah untuk sebuah pelatihan. */
  trainingCertificate(item: EducationItem): { key: string; originalName: string } | null {
    if (!item.clientKey) return null;
    return (this.profile.supportingDocuments || []).find((doc) => doc.key === `education:${item.clientKey}:certificate`) || null;
  }

  /** Bagian profil tempat dokumen ini diunggah. */
  supportingDocumentSource(key: string): string {
    if (key.startsWith('language:')) return 'Kemampuan bahasa';
    if (key.startsWith('certification:')) return 'Sertifikasi';
    return key.endsWith(':certificate') ? 'Pelatihan' : 'Pendidikan';
  }

  /** Buka formulir bagian asal dokumen agar file bisa diganti. */
  editSupportingDocument(key: string): void {
    if (key.startsWith('language:')) { this.openDrawer('additional'); return; }
    if (key.startsWith('certification:')) {
      const list = this.profile.profileDetails?.trainingCertifications || [];
      const index = list.findIndex((item) => item.key && key.includes(item.key));
      this.openDrawer('certification', index >= 0 ? index : null);
      return;
    }
    const item = this.profile.educations.find((edu) => edu.clientKey && key.includes(edu.clientKey));
    if (item) this.openEducationDrawer(key.endsWith(':certificate') ? 'training' : 'education', item);
  }

  /** Pratinjau PDF/foto di dalam halaman; format lain (mis. DOCX lama) langsung diunduh. */
  previewSupportingDocument(key: string, name: string): void {
    if (!/\.(pdf|jpe?g|png|webp)$/i.test(name)) { this.downloadSupportingDocument(key, name); return; }
    this.portal.supportingDocument(key).subscribe({
      next: (blob) => this.openPreview(blob, name),
      error: () => window.alert(translate('Dokumen gagal dibuka. Silakan coba lagi.')),
    });
  }

  downloadSupportingDocument(key: string, name: string): void {
    this.portal.supportingDocument(key).subscribe({
      next: (blob) => this.saveBlob(blob, name),
      error: () => window.alert(translate('Dokumen gagal diunduh. Silakan coba lagi.')),
    });
  }

  private saveBlob(blob: Blob, name: string): void {
    const href = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = href;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  }

  loadProfilePicture(): void {
    this.photo.refresh();
  }

  onProfilePictureSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] || null;
    if (!file) return;

    const allowed = ['image/jpeg', 'image/png'];
    input.value = '';
    if (!allowed.includes(file.type)) {
      this.drawerError = 'Foto profil harus berformat JPG atau PNG.';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      this.drawerError = 'Ukuran foto profil maksimal 10 MB.';
      return;
    }
    this.drawerError = '';
    // Potong dulu sebelum dipakai.
    this.cropSource = file;
  }

  readonly thisMonth = new Date().toISOString().slice(0, 7);
  cropSource: File | null = null;
  photoPreviewOpen = false;

  @HostListener('document:keydown.escape')
  closePhotoPreview(): void { this.photoPreviewOpen = false; }

  applyCroppedPhoto(file: File): void {
    this.cropSource = null;
    this.profilePictureFile = file;
    if (this.profilePicturePreview) URL.revokeObjectURL(this.profilePicturePreview);
    this.profilePicturePreview = URL.createObjectURL(file);
  }

  private applicationsLoaded = false;

  reload(): void {
    this.portal.profile().subscribe((profile) => { this.profile = profile; this.scrollToPendingSection(); });
    this.portal.applications().subscribe((result) => {
      this.applications = result?.content || [];
      this.applicationsLoaded = true;
      this.scrollToPendingSection();
    });
    this.portal.activities().subscribe((items) => this.activities = items || []);
    this.portal.interviews().subscribe((items) => this.interviews = items || []);
  }

  /** Pilihan jenjang; nilai lama yang tidak ada di daftar tetap ditampilkan supaya tidak hilang saat disimpan. */
  get educationLevelOptions(): string[] {
    const current = this.editEducation?.level;
    const levels = this.options.educationLevels;
    return current && !levels.includes(current) ? [current, ...levels] : levels;
  }

  get educationDocuments(): Array<{ key: string; originalName: string }> {
    return (this.profile?.supportingDocuments || []).filter((doc) => !/^(certification|project|award):/.test(doc.key));
  }
  get organizations() { return this.profile?.profileDetails?.organizations || []; }
  organizationPeriod(item: { startDate: string; endDate: string; currentlyActive: boolean }): string {
    const fmt = (v?: string | null) => (v ? this.fmt.fullDate(v) : '');
    return `${fmt(item.startDate)} – ${item.currentlyActive ? 'sekarang' : fmt(item.endDate)}`;
  }
  get projects() { return this.profile?.profileDetails?.projects || []; }
  get awards() { return this.profile?.profileDetails?.awards || []; }
  get achievementDetails() { return this.ensureDetails(); }
  today = new Date().toLocaleDateString('en-CA');
  documentNameFn = (key: string): string => this.documentName(key);
  dropPendingUploads(prefix: string): void { this.pendingUploads = this.pendingUploads.filter((u) => !u.key.startsWith(prefix)); }
  achievementDocument(kind: 'project' | 'award', item: { key?: string | null }): { key: string; originalName: string } | null {
    const key = kind === 'project' ? projectDocKey(item) : awardDocKey(item);
    return (this.profile.supportingDocuments || []).find((doc) => doc.key === key) || null;
  }
  achievementDates(from: string | null | undefined, to: string | null | undefined): string {
    const fmt = (v?: string | null) => (v ? this.fmt.fullDate(v) : '');
    return [fmt(from), fmt(to)].filter(Boolean).join(' – ');
  }
  get certifications(): TrainingCertification[] { return this.profile?.profileDetails?.trainingCertifications || []; }
  get expDetails() {
    const exp = this.editExperience!;
    return exp.details ||= { employmentType: '', industry: '', skills: [], tools: [], resignReason: '' };
  }

  certificateDocument(item: TrainingCertification): { key: string; originalName: string } | null {
    return (this.profile.supportingDocuments || []).find((doc) => doc.key === `certification:${item.key}:certificate`) || null;
  }

  educationDocKey(kind: 'diploma' | 'transcript' | 'certificate'): string { return `education:${this.editEducation?.clientKey}:${kind}`; }
  hasLanguageCertificate(language: { key: string; hasCertificate?: boolean }): boolean {
    return language.hasCertificate ?? !!this.documentName(this.languageDocKey(language));
  }

  setLanguageCertificate(language: { key: string; hasCertificate?: boolean }, checked: boolean): void {
    language.hasCertificate = checked;
    if (!checked) this.pendingUploads = this.pendingUploads.filter((u) => !u.key.startsWith(`language:${language.key}:`));
  }

  languageDocKey(language: { key: string }): string { return `language:${language.key}:certificate`; }

  get languageSkills() { return this.ensureDetails().languageSkills ||= []; }

  addLanguage(): void { this.languageSkills.push({ key: uid(), name: '', proficiency: '' }); }

  removeLanguage(index: number): void {
    const [language] = this.languageSkills.splice(index, 1);
    if (language) this.pendingUploads = this.pendingUploads.filter((u) => !u.key.startsWith(`language:${language.key}:`));
  }

  toggleNoLanguage(checked: boolean): void {
    const details = this.ensureDetails();
    details.noLanguage = checked;
    if (checked) {
      this.pendingUploads = this.pendingUploads.filter((u) => !u.key.startsWith('language:'));
      details.languageSkills = [];
    } else if (!details.languageSkills.length) {
      this.addLanguage();
    }
  }

  certDocKey(): string { return `certification:${this.editCert?.key}:certificate`; }

  documentName(key: string): string {
    const pending = this.pendingUploads.find((u) => u.key === key)?.file.name;
    if (pending) return pending;
    if (this.removedDocKeys.includes(key)) return '';
    return this.profile.supportingDocuments?.find((d) => d.key === key)?.originalName || '';
  }
  isPendingDoc(key: string): boolean { return this.pendingUploads.some((u) => u.key === key); }
  docPendingFn = (key: string): boolean => this.isPendingDoc(key);

  /** Dokumen tersimpan yang dihapus kandidat; dikirim saat Simpan. */
  removedDocKeys: string[] = [];
  filePreview: FilePreview | null = null;

  removeDocument(key: string): void {
    if (this.isPendingDoc(key)) {
      this.pendingUploads = this.pendingUploads.filter((u) => u.key !== key);
    }
    if (this.profile.supportingDocuments?.some((d) => d.key === key) && !this.removedDocKeys.includes(key)) {
      this.removedDocKeys = [...this.removedDocKeys, key];
    }
  }

  previewDocument(key: string): void {
    const pending = this.pendingUploads.find((u) => u.key === key)?.file;
    if (pending) { this.openPreview(pending, pending.name); return; }
    const doc = this.profile.supportingDocuments?.find((d) => d.key === key);
    if (!doc) return;
    this.portal.supportingDocument(key).subscribe({
      next: (blob) => this.openPreview(blob, doc.originalName),
      error: () => window.alert(translate('Dokumen gagal dibuka. Silakan coba lagi.')),
    });
  }

  previewCv(): void {
    if (this.cvFile) { this.openPreview(this.cvFile, this.cvFile.name); return; }
    if (!this.profile.cvOriginalName) return;
    if (!/\.(pdf|jpe?g|png|webp)$/i.test(this.profile.cvOriginalName)) { this.downloadCv(); return; }
    this.portal.cv().subscribe({
      next: (blob) => this.openPreview(blob, this.profile.cvOriginalName || 'CV'),
      error: () => window.alert(translate('CV gagal diunduh. Silakan coba lagi.')),
    });
  }

  private openPreview(blob: Blob, name: string): void {
    this.closePreview();
    this.filePreview = { url: URL.createObjectURL(blob), name, type: blob.type };
  }

  closePreview(): void {
    if (this.filePreview) URL.revokeObjectURL(this.filePreview.url);
    this.filePreview = null;
  }

  async selectDocument(event: Event, key: string): Promise<void> {
    const input = event.target as HTMLInputElement;
    const picked = input.files?.[0];
    if (!picked) return;
    // PDF atau foto (JPG/PNG). Foto besar dari HP otomatis diperkecil agar muat di batas 2 MB.
    const file = /\.(jpe?g|png)$/i.test(picked.name) ? await shrinkImageToLimit(picked, 2 * 1024 * 1024) : picked;
    if (!/\.(pdf|jpe?g|png)$/i.test(file.name) || file.size > 2 * 1024 * 1024) {
      input.value = '';
      this.drawerError = 'File harus berformat PDF, JPG, atau PNG dan maksimal 2 MB.';
      return;
    }
    this.drawerError = '';
    this.pendingUploads = [...this.pendingUploads.filter((u) => u.key !== key), { key, file }];
  }

  setSalaryMax(value: number | null): void { this.ensureDetails().expectedSalaryMax = value === null || (value as any) === '' ? null : Number(value); }

  get formalEducations(): EducationItem[] { return (this.profile?.educations || []).filter((item) => item.type === 'FORMAL'); }
  get informalEducations(): EducationItem[] { return (this.profile?.educations || []).filter((item) => item.type === 'INFORMAL'); }
  get firstPortfolio(): string { return this.profile?.portfolios?.find((item) => item.url)?.title || ''; }
  get headline(): string {
    const current = this.profile?.workExperiences?.find((item) => item.currentJob);
    if (current) return `${current.position} di ${current.companyName}`;
    return this.profile?.relatedJobPositions?.[0] || 'Kandidat Talent Pool Sarinah';
  }
  get drawerTitle(): string {
    const map: Record<DrawerSection, string> = {
      cv: 'Ganti CV',
      header: 'Ubah Profil',
      personal: 'Ubah Data Pribadi',
      interest: 'Ubah Minat Karier',
      about: 'Tentang Saya',
      experience: this.drawerIndex == null ? 'Tambah Pengalaman Kerja' : 'Ubah Pengalaman Kerja',
      education: this.drawerIndex == null ? 'Tambah Pendidikan' : 'Ubah Pendidikan',
      training: this.drawerIndex == null ? 'Tambah Pelatihan' : 'Ubah Pelatihan',
      certification: this.drawerIndex == null ? 'Tambah Sertifikasi' : 'Ubah Sertifikasi',
      achievements: 'My Achievements',
      organizations: 'Pengalaman Organisasi',
      additional: 'Informasi Tambahan',
    };
    return this.drawerSection ? map[this.drawerSection] : '';
  }

  initials(name: string): string {
    return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
  }

  splitList(value: string, limit = 3): string[] {
    return String(value || '').split(',').map((item) => item.trim()).filter(Boolean).slice(0, limit);
  }

  get languageSummary(): string {
    const skills = (this.profile?.profileDetails?.languageSkills || []).filter((item) => item.name);
    if (skills.length) return skills.map((item) => `${item.name} (${item.proficiency.toLowerCase()})`).join(', ');
    if (this.profile?.profileDetails?.noLanguage) return 'Tidak memiliki keahlian berbahasa';
    return this.profile?.languanges || '-';
  }

  openDrawer(section: DrawerSection, index: number | null = null): void {
    this.snapshot = structuredClone(this.profile);
    this.drawerSection = section;
    this.drawerIndex = index;
    this.editExperience = null;
    this.editEducation = null;
    this.editCert = null;
    this.pendingUploads = [];
    this.removedDocKeys = [];
    this.cvFile = null;
    this.cvRemoved = false;
    this.drawerError = '';

    if (section === 'additional') {
      const details = this.ensureDetails();
      if (!details.noLanguage && !(details.languageSkills || []).length) this.addLanguage();
    }
    if (section === 'certification') {
      const list = this.ensureDetails().trainingCertifications ||= [];
      this.editCert = index == null
        ? { key: uid(), name: '', issuingOrganization: '', issueDate: '', expiryDate: '', credentialId: '', credentialUrl: '' }
        : structuredClone(list[index]);
      if (!this.editCert.key) this.editCert.key = uid();
    }
    if (section === 'experience') {
      this.editExperience = index == null
        ? { companyName: '', position: '', startDate: '', endDate: null, currentJob: false, description: '', details: { employmentType: '', industry: '', skills: [], tools: [], resignReason: '' } }
        : structuredClone(this.profile.workExperiences[index]);
      if (this.editExperience) this.editExperience.details ||= { employmentType: '', industry: '', skills: [], tools: [], resignReason: '' };
    }
    if (section === 'education' || section === 'training') {
      const type = section === 'education' ? 'FORMAL' : 'INFORMAL';
      this.editEducation = index == null
        ? { type, clientKey: uid(), institution: '', level: '', major: '', startYear: null, endYear: null, description: '', ipk: null }
        : structuredClone(this.profile.educations[index]);
      if (this.editEducation && !this.editEducation.clientKey) this.editEducation.clientKey = uid();
    }
    this.drawerOpen = true;
  }

  private ensureDetails() {
    return this.profile.profileDetails ||= {
      gender: '', postalCode: '', region: '', linkedinUrl: '', socialPlatform: '', socialUsername: '',
      expectedSalaryMax: null, noExperience: false, languageSkills: [], trainingCertifications: [],
    };
  }

  setLinkedInUrl(value: string): void { this.ensureDetails().linkedinUrl = value; }

  setDetail(field: 'gender' | 'region' | 'postalCode' | 'residentialPostalCode' | 'residentialRegion', value: string): void { this.ensureDetails()[field] = value; }

  get socialDetails() { return this.ensureDetails(); }
  get socials(): string[] { return socialList(this.profile?.profileDetails); }

  openEducationDrawer(section: 'education' | 'training', item: EducationItem): void {
    const index = this.profile.educations.indexOf(item);
    this.openDrawer(section, index >= 0 ? index : null);
  }

  cancelDrawer(): void {
    if (this.snapshot) this.profile = this.snapshot;
    this.closeDrawer();
  }

  backdropClose(event: MouseEvent): void {
    if ((event.target as HTMLElement).classList.contains('drawer-backdrop')) this.cancelDrawer();
  }

  private validateDrawer(): string {
    const p = this.profile;
    if (this.drawerSection === 'cv') return this.cvFile ? '' : (this.cvRemoved ? 'CV wajib ada. Pilih file CV baru.' : 'Pilih file CV terlebih dahulu.');
    const text = (v: unknown) => String(v ?? '').trim();
    const year = (v: unknown) => Number.isInteger(Number(v)) && Number(v) >= 1950 && Number(v) <= new Date().getFullYear() + 10;
    if (this.drawerSection === 'header') {
      if (!text(p.fullName)) return 'Nama lengkap wajib diisi.';
      if (!/^\d{8,15}$/.test(text(p.phone))) return 'Nomor WhatsApp harus 8–15 digit angka.';
    }
    if (this.drawerSection === 'personal') {
      const d = p.profileDetails;
      if (!p.sameAsCitizenIdAddress) {
        if (!text(p.residentialAddress)) return 'Alamat domisili wajib diisi.';
        if (!/^\d{5}$/.test(d?.residentialPostalCode || '') || !text(d?.residentialRegion)) return 'Lengkapi kode pos dan pilihan wilayah domisili.';
      }
    }
    if (this.drawerSection === 'interest' && !p.jobInterests.length) return 'Pilih minimal satu fungsi yang diminati.';
    if (this.drawerSection === 'experience' && this.editExperience) {
      const e = this.editExperience, d = this.expDetails;
      if (!text(e.position) || !text(e.companyName) || !text(d.employmentType) || !text(d.industry) || !text(e.description)) return 'Lengkapi posisi, perusahaan, status, industri, dan tugas.';
      if (!e.startDate || (!e.currentJob && (!e.endDate || e.endDate < e.startDate))) return 'Periksa tanggal kerja. Tanggal selesai tidak boleh sebelum tanggal mulai.';
      if (!d.skills.length || !d.tools.length) return 'Pilih minimal satu keahlian dan satu tools.';
      if (!e.currentJob && !text(d.resignReason)) return 'Alasan berhenti wajib diisi.';
      if (e.currentJob) { e.endDate = null; d.resignReason = ''; }
    }
    if (this.drawerSection === 'education' && this.editEducation) {
      const e = this.editEducation;
      if (!e.level || !text(e.institution) || !text(e.major) || !text(e.ipk)) return 'Jenjang, institusi, jurusan, dan IPK / nilai wajib diisi.';
      if (!Number.isFinite(Number(e.ipk))) return 'IPK / nilai harus berupa angka.';
      if (!year(e.startYear) || !year(e.endYear) || Number(e.endYear) < Number(e.startYear)) return 'Tahun pendidikan harus valid dan tahun selesai tidak boleh sebelum tahun mulai.';
      if (!this.documentName(this.educationDocKey('diploma')) || !this.documentName(this.educationDocKey('transcript'))) return 'Ijazah dan transkrip wajib diunggah (PDF/JPG/PNG, maks. 2 MB).';
    }
    if (this.drawerSection === 'training' && this.editEducation) {
      const e = this.editEducation;
      if (!this.trainingKinds.includes(e.level || '') || !text(e.major) || !text(e.institution)) return 'Jenis, nama pelatihan, dan penyelenggara wajib diisi.';
      if (!year(e.startYear)) return 'Tahun pelatihan harus valid.';
    }
    if (this.drawerSection === 'certification' && this.editCert) {
      const c = this.editCert;
      if (!text(c.name) || !text(c.issuingOrganization) || !text(c.credentialId) || !c.issueDate || !c.expiryDate) return 'Lengkapi nama, penyelenggara atau institusi penerbit, nomor, dan masa berlaku sertifikasi.';
      if (c.expiryDate < c.issueDate) return 'Masa berlaku sertifikasi: tanggal akhir tidak boleh sebelum tanggal mulai.';
      if (!this.documentName(this.certDocKey())) return 'Upload sertifikat wajib diisi (PDF/JPG/PNG, maks. 2 MB).';
    }
    if (this.drawerSection === 'achievements') return achievementsError(this.ensureDetails(), this.today);
    if (this.drawerSection === 'organizations') return organizationsError(this.ensureDetails(), this.today);
    if (this.drawerSection === 'additional') {
      const d = this.ensureDetails();
      const min = Number(p.expectedSalary), max = Number(d.expectedSalaryMax);
      if (!(min >= 0) || p.expectedSalary == null || !(max >= min) || d.expectedSalaryMax == null) return 'Isi rentang ekspektasi gaji yang valid. Maksimum harus sama atau lebih besar dari minimum.';
      if (!p.preferredLocations.length) return 'Pilih minimal satu lokasi kerja yang diminati.';
      if (!d.noLanguage) {
        const skills = d.languageSkills || [];
        if (!skills.length || skills.some((l) => !text(l.name) || !l.proficiency)) return 'Bahasa dan tingkat penguasaan wajib diisi, atau centang tidak memiliki keahlian berbahasa.';
        if (skills.some((l) => this.hasLanguageCertificate(l) && !this.documentName(this.languageDocKey(l)))) return 'Upload sertifikat bahasa untuk bahasa yang dicentang memiliki sertifikat (PDF/JPG/PNG, maks. 2 MB), atau hilangkan centangnya.';
      }
      cleanSocial(d);
      if (!(d.socialPlatform || '').trim() || !(d.socialUsername || '').trim()) return 'Media sosial dan username wajib diisi.';
      return socialError(d);
    }
    return '';
  }

  saveDrawer(): void {
    this.drawerError = this.validateDrawer();
    const drawer = document.querySelector<HTMLElement>('.drawer');
    if (this.drawerError) { highlightRequired(drawer); return; }
    clearRequired(drawer);
    if (this.drawerSection === 'experience' && this.editExperience) {
      if (this.drawerIndex == null) this.profile.workExperiences = [...this.profile.workExperiences, this.editExperience];
      else this.profile.workExperiences[this.drawerIndex] = this.editExperience;
    }

    if ((this.drawerSection === 'education' || this.drawerSection === 'training') && this.editEducation) {
      if (this.drawerIndex == null || this.drawerIndex < 0) this.profile.educations = [...this.profile.educations, this.editEducation];
      else this.profile.educations[this.drawerIndex] = this.editEducation;
    }

    if (this.drawerSection === 'certification' && this.editCert) {
      const d = this.ensureDetails();
      const list = [...(d.trainingCertifications || [])];
      if (this.drawerIndex == null) list.push(this.editCert); else list[this.drawerIndex] = this.editCert;
      d.trainingCertifications = list;
      d.noCertification = false;
    }
    if (this.drawerSection === 'training') this.ensureDetails().noTraining = false;
    if (this.drawerSection === 'additional') {
      const d = this.ensureDetails();
      this.profile.languanges = d.noLanguage ? '' : (d.languageSkills || []).map((l) => l.name).join(', ');
    }
    if (this.drawerSection === 'experience') {
      this.ensureDetails().noExperience = false;
      this.syncDerivedFromExperience();
    }

    this.saving = true;
    this.portal.saveProfile(this.profile, this.profilePictureFile, this.cvFile, [], this.pendingUploads, this.removedDocKeys).subscribe({
      next: (profile) => {
        this.profile = profile;
        this.saving = false;
        const photoChanged = !!this.profilePictureFile;
        this.closeDrawer();
        if (photoChanged) this.loadProfilePicture();
      },
      error: (error) => {
        this.saving = false;
        this.drawerError = apiErrorMessage(error, 'Perubahan belum tersimpan. Periksa data Anda, lalu coba lagi.');
      },
    });
  }

  /** Tools, industri, dan posisi minat diturunkan dari pengalaman kerja, sama seperti saat onboarding. */
  private syncDerivedFromExperience(): void {
    const work = this.profile.workExperiences;
    this.profile.tools = Array.from(new Set(work.flatMap((exp) => exp.details?.tools || []))).slice(0, 20);
    this.profile.relatedIndustries = Array.from(new Set(work.map((exp) => exp.details?.industry || '').filter(Boolean))).slice(0, 3);
  }

  private closeDrawer(): void {
    this.editCert = null;
    this.pendingUploads = [];
    this.drawerError = '';
    this.drawerOpen = false;
    this.drawerSection = null;
    this.drawerIndex = null;
    this.snapshot = null;
    this.editExperience = null;
    this.editEducation = null;
    this.profilePictureFile = null;
    this.cvFile = null;
    this.cvRemoved = false;
    this.removedDocKeys = [];
    if (this.profilePicturePreview) URL.revokeObjectURL(this.profilePicturePreview);
    this.profilePicturePreview = null;
  }
}
