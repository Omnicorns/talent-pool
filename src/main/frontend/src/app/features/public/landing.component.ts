
import { inject, Component } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CareerHeaderComponent } from '../../shared/career-header.component';
import { CareerFooterComponent } from '../../shared/career-footer.component';
import { IconComponent } from '../../shared/icon.component';
import { TalentAuthService } from '../../core/service/api/talent-auth.service';
import { LifeCarouselComponent } from './life-carousel.component';
import { LIFE_SLIDE_SECONDS } from './life-at-sarinah.config';
import { LandingData, SiteContentService } from '../../core/service/api/site-content.service';

import { SupergraphicComponent } from '../../shared/supergraphic.component';
@Component({
    selector: 'app-landing',
    imports: [RouterLink, CareerHeaderComponent, CareerFooterComponent, IconComponent, LifeCarouselComponent, SupergraphicComponent],
    template: `
    <div class="site">
      <app-career-header active="home"></app-career-header>
    
      @if (site) {
        <main>
          <section class="hero" [class.hero-supergraphic]="site.visual.mode === 'supergraphic'" aria-labelledby="hero-title">
            <svg class="hero-motif" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
              <g fill="currentColor">@for (angle of petals; track angle) {
                <path d="M50 50C36 36 36 13 50 4c14 9 14 32 0 46Z" [attr.transform]="'rotate(' + angle + ' 50 50)'"></path>
              }</g>
            </svg>
            @if (site.visual.mode === 'supergraphic') {
              <app-supergraphic class="hero-pattern" tone="dark" [seed]="5"></app-supergraphic>
            }
            <div class="hero-copy">
              <h1 id="hero-title">{{ site.hero.title }}</h1>
              <p>{{ site.hero.subtitle }}</p>
              <div class="hero-actions">
                <a routerLink="/open-positions" class="btn btn-primary btn-lg">{{ site.hero.primaryCta }} <app-icon name="arrow-up-right" [size]="16"></app-icon></a>
                <a [routerLink]="talentPoolLink" class="btn btn-secondary btn-lg">{{ site.hero.secondaryCta }}</a>
              </div>
            </div>
            <div class="hero-media" [class.is-supergraphic]="site.visual.mode === 'supergraphic'">
              @if (site.visual.mode === 'supergraphic') {
                <app-supergraphic [seed]="3"></app-supergraphic>
              } @else {
                <img [src]="site.heroImages[0]" width="611" height="462"
                  [alt]="heroAlt" fetchpriority="high">
              }
            </div>
          </section>
          <section class="values" aria-label="Alasan bergabung dengan Sarinah">
            <div class="container">
              <div class="values-card" [class.values-no-icon]="site.valuesStyle.display === 'none'" [class.values-image]="site.valuesStyle.display === 'image'">
                @for (item of site.values; track item; let i = $index) {
                  <article class="value">
                    @if (site.valuesStyle.display === 'image' && site.valueImages[i]) {
                      <img class="value-image" [src]="site.valueImages[i]" alt="" loading="lazy">
                    } @else if (site.valuesStyle.display !== 'none') {
                      <span class="value-icon"><app-icon [name]="item.icon" [size]="24" [stroke]="1.7"></app-icon></span>
                    }
                    <h2>{{ item.title }}</h2>
                    <p>{{ item.text }}</p>
                  </article>
                }
              </div>
            </div>
          </section>
          <section id="life" class="life" aria-labelledby="life-title">
            <div class="life-banner">
              <div class="container">
                @if (site.lifeHeading.eyebrow) { <p class="eyebrow">{{ site.lifeHeading.eyebrow }}</p> }
                <h2 id="life-title">{{ site.lifeHeading.title }}</h2>
                @if (site.lifeHeading.tagline) { <p class="life-tagline">{{ site.lifeHeading.tagline }}</p> }
                @if (site.lifeHeading.lead) { <p class="life-lead">{{ site.lifeHeading.lead }}</p> }
              </div>
            </div>
            <div class="container">
              <div class="life-panel life-panel-carousel">
                <app-life-carousel [programs]="site.programs" [seconds]="slideSeconds"></app-life-carousel>
              </div>
            </div>
          </section>
          <section class="career-cta" [class.is-supergraphic]="site.visual.mode === 'supergraphic'" aria-labelledby="career-cta-title">
            @if (site.visual.mode === 'supergraphic') {
              <app-supergraphic class="career-cta-bg" [seed]="11"></app-supergraphic>
            } @else {
              <img class="career-cta-bg" [src]="site.heroImages[0]" alt="" loading="lazy">
            }
            <div class="container career-cta-inner">
              <h2 id="career-cta-title">{{ site.cta.title }}</h2>
              <p>{{ site.cta.text }}</p>
              <a routerLink="/open-positions" class="btn btn-primary btn-lg">{{ site.cta.button }} <app-icon name="arrow-up-right" [size]="16"></app-icon></a>
            </div>
          </section>
          <section id="faq" class="section">
            <div class="container">
              <div class="faq-layout">
                <div class="faq-intro">
                  <span class="eyebrow-red">{{ site.faqHeading.eyebrow }}</span>
                  <h2>{{ site.faqHeading.title }}</h2>
                  <p>{{ site.faqHeading.text }}</p>
                </div>
                <div class="faq">
                  @for (item of site.faqs; track item; let first = $first) {
                    <details [open]="first">
                      <summary>{{ item.q }} <app-icon name="chevron-down" [size]="20"></app-icon></summary>
                      <p>{{ item.a }}</p>
                    </details>
                  }
                </div>
              </div>
            </div>
          </section>
        </main>
      }
      @if (site) {
        <app-career-footer></app-career-footer>
      }
    </div>
    `
})
export class LandingComponent {
  readonly petals = [0, 45, 90, 135, 180, 225, 270, 315];

  site: LandingData | null = null;
  readonly slideSeconds = LIFE_SLIDE_SECONDS;

  constructor(private auth: TalentAuthService, content: SiteContentService) {
    const router = inject(Router);
    const fragment = inject(ActivatedRoute).snapshot.fragment;
    // Tautan lama /#open-positions -> halaman lowongan tersendiri
    if (fragment === 'open-positions' || (typeof location !== 'undefined' && location.hash === '#open-positions')) {
      router.navigateByUrl('/open-positions', { replaceUrl: true });
    } else if (auth.authenticated && !fragment && !router.currentNavigation()?.extras.state?.['showLanding']) {
      // Kandidat yang masih login langsung ke Profil saya (atau melanjutkan isi data). Menu Life at Sarinah dan FAQ,
      // serta tautan "Kembali ke beranda" (state showLanding), tetap membuka landing.
      router.navigateByUrl(this.talentPoolLink, { replaceUrl: true });
      return;
    }
    content.landing().subscribe((site) => this.site = site);
  }

  get heroAlt(): string {
    return this.site?.heroImages[0].startsWith('assets/') ? 'Dua karyawan Sarinah berbusana tenun dan batik bekerja bersama di depan laptop' : 'Sarinah';
  }

  get talentPoolLink(): string {
    if (!this.auth.authenticated) return '/register';
    return this.auth.session?.onboardingCompleted === false ? '/onboarding' : '/portal';
  }
}
