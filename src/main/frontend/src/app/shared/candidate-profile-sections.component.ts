
import { Component, Input } from '@angular/core';
import { FMT } from './labels';
import { whatsappLink } from './whatsapp';
import { IconComponent } from './icon.component';
import { TalentProfileDetailsComponent } from './talent-profile-details.component';

/** Ringkasan lengkap profil kandidat untuk backoffice (dipakai di menu Kandidat dan review pelamar di Lowongan). */
@Component({
    selector: 'app-candidate-profile-sections',
    host: { class: 'cps' },
    imports: [IconComponent, TalentProfileDetailsComponent],
    template: `
            @if (selected.tools?.length) {
              <section class="drawer-section">
                <h3>Tools yang dikuasai</h3>
                <div class="chips">@for (tool of selected.tools; track tool) {
                  <span class="chip">{{ tool }}</span>
                }</div>
              </section>
            }
            
            <section class="drawer-section">
              <h3>Kontak</h3>
              <dl class="facts two">
                <div><dt>Email</dt><dd>{{ selected.email || '-' }}</dd></div>
                <div><dt>WhatsApp</dt><dd>@if (waLink; as link) {<a class="wa-link" [href]="link" target="_blank" rel="noopener" title="Chat WhatsApp">{{ selected.phone }}</a>} @else { {{ selected.phone || '-' }} }</dd></div>
              </dl>
            </section>
            
            @if (selected.about) {
              <section class="drawer-section">
                <h3>Tentang kandidat</h3>
                <p class="about-copy">{{ selected.about }}</p>
              </section>
            }
            
            <section class="drawer-section">
              <h3>Pengalaman kerja</h3>
              @for (exp of selected.workExperiences; track exp) {
                <article class="detail-item">
                  <strong class="di-title">{{ exp.position }}</strong>
                  <span class="di-sub">{{ exp.companyName }}</span>
                  <span class="di-meta">{{ fmt.monthYear(exp.startDate) }} – {{ exp.currentJob ? 'sekarang' : fmt.monthYear(exp.endDate) }}</span>
                  @if (exp.description) {
                    <p class="di-desc">{{ exp.description }}</p>
                  }
                  @if (exp.details?.skills?.length || exp.details?.tools?.length) {
                    <div class="chips" style="margin-top: 8px">
                      @for (skill of (exp.details?.skills || []).concat(exp.details?.tools || []); track skill) {
                        <span class="chip">{{ skill }}</span>
                      }
                    </div>
                  }
                </article>
              }
              @if (!selected.workExperiences?.length) {
                <p class="muted" style="font-size: 14px">Belum ada pengalaman kerja.</p>
              }
            </section>
            
            @if (selected.profileDetails?.organizations?.length) {
              <section class="drawer-section">
                <h3>Pengalaman organisasi</h3>
                @for (item of selected.profileDetails?.organizations || []; track item) {
                  <article class="detail-item">
                    <strong class="di-title">{{ item.name }}</strong>
                    <span class="di-sub">{{ item.role }}{{ item.level ? ' · ' + item.level : '' }}{{ item.type ? ' · ' + item.type : '' }}</span>
                    <span class="di-meta">{{ item.startDate ? fmt.fullDate(item.startDate) : '-' }} – {{ item.currentlyActive ? 'sekarang' : (item.endDate ? fmt.fullDate(item.endDate) : '-') }}</span>
                    @if (item.description) {
                      <p class="di-desc">{{ item.description }}</p>
                    }
                  </article>
                }
              </section>
            }
            
            <section class="drawer-section">
              <h3>Pendidikan dan pelatihan</h3>
              @for (edu of selected.educations; track edu) {
                <article class="detail-item">
                  <strong class="di-title">{{ edu.institution }}</strong>
                  <span class="di-sub">{{ edu.level || '-' }}{{ edu.major ? ', ' + edu.major : '' }}</span>
                  <span class="di-meta">{{ edu.startYear || '-' }}–{{ edu.endYear || '-' }}{{ edu.ipk ? ' · IPK ' + edu.ipk : '' }}</span>
                  @if (edu.description) {
                    <p class="di-desc">{{ edu.description }}</p>
                  }
                </article>
              }
              @for (cert of selected.profileDetails?.trainingCertifications || []; track cert) {
                <article class="detail-item">
                  <strong class="di-title">{{ cert.name }}</strong>
                  <span class="di-sub">{{ cert.issuingOrganization }}</span>
                  <span class="di-meta">{{ cert.expiryDate ? 'Berlaku sampai ' + fmt.fullDate(cert.expiryDate) : 'Tanpa masa berlaku' }}</span>
                </article>
              }
            </section>
            
            @if (selected.profileDetails?.projects?.length || selected.profileDetails?.awards?.length) {
              <section class="drawer-section">
                <h3>My Achievements</h3>
                @for (item of selected.profileDetails?.projects || []; track item) {
                  <article class="detail-item">
                    <strong class="di-title">{{ item.name }}</strong>
                    <span class="di-sub">{{ joinParts(item.role, item.organization) || 'Proyek' }}</span>
                    <span class="di-meta">Proyek · {{ item.category }}</span>
                    @if (item.description) {
                      <p class="di-desc">{{ item.description }}</p>
                    }
                  </article>
                }
                @for (item of selected.profileDetails?.awards || []; track item) {
                  <article class="detail-item">
                    <strong class="di-title">{{ item.name }}</strong>
                    <span class="di-sub">{{ item.institution || 'Penghargaan' }}</span>
                    <span class="di-meta">Penghargaan · {{ item.category }}{{ item.level ? ' · ' + item.level : '' }}</span>
                    @if (item.description) {
                      <p class="di-desc">{{ item.description }}</p>
                    }
                  </article>
                }
              </section>
            }
            
            <section class="drawer-section">
              <h3>Data pribadi</h3>
              <app-talent-profile-details [profile]="selected" [backoffice]="true"></app-talent-profile-details>
            </section>
            
            @if (selected.portfolios?.length) {
              <section class="drawer-section">
                <h3>Portofolio</h3>
                @for (item of selected.portfolios; track item) {
                  <a class="link" [href]="item.url" target="_blank" rel="noreferrer">
                    {{ item.title || item.originalName || 'Portofolio' }} <app-icon name="arrow-up-right" [size]="14"></app-icon>
                  </a>
                }
              </section>
            }
            `
})
export class CandidateProfileSectionsComponent {
  @Input({ required: true }) selected: any;
  readonly fmt = FMT;
  get waLink(): string | null { return whatsappLink(this.selected?.phone); }
  joinParts(...parts: (string | null | undefined)[]): string { return parts.filter((p) => !!p && String(p).trim()).join(' · '); }
}
