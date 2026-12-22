
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Branding, DEFAULT_BRANDING, SiteContentService } from '../core/service/api/site-content.service';
import { DEFAULT_PARTNER_LOGO } from '../features/public/site-defaults';

@Component({
    selector: 'app-career-footer',
    imports: [RouterLink],
    template: `
    <footer class="site-footer">
      <div class="container">
        <div>
          <a routerLink="/" [state]="{ showLanding: true }" class="footer-logos" aria-label="Beranda Sarinah Karier">
            <img class="footer-logo-partner" [src]="partnerLogo" alt="Danantara Indonesia">
            <img class="footer-logo-brand" [src]="b.brandLogo" alt="Sarinah">
          </a>
          @if (b.footer.aboutTitle) { <h2 class="footer-about-title">{{ b.footer.aboutTitle }}</h2> }
          <p>{{ b.footer.description }}</p>
        </div>
        <nav aria-label="Tautan">
          <h2>{{ b.footer.exploreTitle }}</h2>
          <a routerLink="/" [state]="{ showLanding: true }">{{ b.header.navHome }}</a>
          <a routerLink="/" fragment="life">{{ b.header.navLife }}</a>
          <a routerLink="/open-positions">{{ b.header.navOpen }}</a>
          <a routerLink="/" fragment="faq">{{ b.header.navFaq }}</a>
        </nav>
        <div>
          <h2>{{ b.footer.contactTitle }}</h2>
          <address>
            @if (b.footer.company) {
              <span>{{ b.footer.company }}</span>
            }
            @if (b.footer.address) {
              <span>{{ b.footer.address }}</span>
            }
            @if (b.footer.phone) {
              <a [href]="'tel:' + phoneHref">{{ b.footer.phone }}</a>
            }
            @if (b.footer.email) {
              <a [href]="'mailto:' + b.footer.email">{{ b.footer.email }}</a>
            }
          </address>
        </div>
      </div>
      <div class="site-footer-bottom">
        <div class="container">
          <span>© {{ year }} {{ b.footer.copyright }}</span>
          <span>{{ b.footer.tagline }}</span>
        </div>
      </div>
    </footer>
    `
})
export class CareerFooterComponent {
  readonly year = new Date().getFullYear();
  b: Branding = DEFAULT_BRANDING;

  constructor(site: SiteContentService) {
    site.branding().subscribe((branding) => (this.b = branding));
  }

  get phoneHref(): string {
    return (this.b.footer.phone || '').replace(/[^\d+]/g, '');
  }

  /**
   * Footer berlatar gelap: logo Danantara bawaan memakai versi negative resmi (tulisan putih, tanda D tetap
   * hitam dengan sayap merah-putih). Logo mitra yang diunggah lewat Banner ditampilkan apa adanya.
   */
  get partnerLogo(): string {
    return this.b.partnerLogo === DEFAULT_PARTNER_LOGO ? 'images/Danantara_Indonesia_negative.png' : this.b.partnerLogo;
  }
}
