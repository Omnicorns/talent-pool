
import { Component, DestroyRef, ElementRef, HostListener, Input, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { TalentAuthService } from '../core/service/api/talent-auth.service';
import { IconComponent } from './icon.component';
import { Branding, DEFAULT_BRANDING, SiteContentService } from '../core/service/api/site-content.service';
import { initials } from './labels';
import { I18nService } from '../core/i18n/i18n.service';
import { ProfilePhotoService } from '../core/service/profile-photo.service';
import { scrollToSectionBelowHeader } from './scroll-to-section';

@Component({
    selector: 'app-career-header',
    imports: [RouterLink, IconComponent],
    template: `
    <header class="site-header">
      <div class="container">
        <a [routerLink]="homeLink" class="site-brand" aria-label="Beranda Sarinah Karier">
          <img [src]="b.partnerLogo" alt="Danantara Indonesia">
        </a>
    
        <nav id="site-navigation" class="site-nav" [class.open]="mobileMenuOpen" aria-label="Navigasi utama">
          <a [routerLink]="homeLink" [class.active]="(active === 'home' || (auth.authenticated && active === 'portal')) && sectionActive === ''" (click)="goHome($event)">{{ b.header.navHome }}</a>
          <button type="button" [class.active]="sectionActive === 'life'" (click)="goToSection('life')">{{ b.header.navLife }}</button>
          <a routerLink="/open-positions" [class.active]="active === 'open'" (click)="mobileMenuOpen = false">{{ b.header.navOpen }}</a>
          <button type="button" [class.active]="sectionActive === 'faq'" (click)="goToSection('faq')">{{ b.header.navFaq }}</button>
          @if (!auth.authenticated) {
            <a class="nav-signin" routerLink="/sign-in" (click)="mobileMenuOpen = false">{{ b.header.signIn }}</a>
          }
        </nav>
    
        <div class="site-actions">
          <div class="lang-switch" role="group" aria-label="Pilih bahasa" data-no-translate>
            <button type="button" [class.on]="i18n.language === 'id'" [attr.aria-pressed]="i18n.language === 'id'"
              (click)="i18n.choose('id')" lang="id" title="Bahasa Indonesia">ID</button>
            <button type="button" [class.on]="i18n.language === 'en'" [attr.aria-pressed]="i18n.language === 'en'"
              (click)="i18n.choose('en')" lang="en" title="English">EN</button>
          </div>
          @if (!auth.authenticated) {
            <a class="btn btn-secondary btn-sm desktop-only" routerLink="/sign-in">{{ b.header.signIn }}</a>
          }
    
          @if (auth.authenticated) {
            <div class="account">
              <button type="button" class="account-chip" [attr.aria-expanded]="accountMenuOpen" aria-haspopup="menu"
                aria-label="Menu akun" (click)="toggleAccountMenu(); mobileMenuOpen = false">
                <span class="avatar">
                  @if (photoUrl) {
                    <img [src]="photoUrl" alt="">
                  } @else {
                    {{ userInitials }}
                  }
                </span>
                <strong>{{ auth.session?.fullName || 'Talent' }}</strong>
                <app-icon name="chevron-down" [size]="16"></app-icon>
              </button>
              @if (accountMenuOpen) {
                <div class="menu-pop" role="menu">
                  <div class="menu-pop-head">
                    <strong>{{ auth.session?.fullName || 'Talent' }}</strong>
                    <small>{{ auth.session?.email }}</small>
                  </div>
                  <a routerLink="/portal" role="menuitem" class="menu-item" (click)="accountMenuOpen = false">
                    <app-icon name="users"></app-icon> Profil saya
                  </a>
                  <a routerLink="/portal" fragment="my-applications" role="menuitem" class="menu-item" (click)="goToApplications($event)">
                    <app-icon name="clipboard"></app-icon> Lamaran saya
                  </a>
                  <a routerLink="/portal" [queryParams]="{ password: 1 }" role="menuitem" class="menu-item" (click)="accountMenuOpen = false">
                    <app-icon name="shield"></app-icon> Ubah password
                  </a>
                  <button type="button" role="menuitem" class="menu-item danger" (click)="logout()">
                    <app-icon name="logout"></app-icon> Keluar
                  </button>
                </div>
              }
            </div>
          }
    
          <a [routerLink]="homeLink" aria-label="Sarinah" class="site-brand">
            <img class="sarinah-mark" [src]="b.brandLogo" alt="Sarinah">
          </a>
    
          <button type="button" class="icon-btn menu-toggle" (click)="mobileMenuOpen = !mobileMenuOpen"
            [attr.aria-expanded]="mobileMenuOpen" aria-controls="site-navigation"
            [attr.aria-label]="mobileMenuOpen ? 'Tutup menu' : 'Buka menu'">
            <app-icon [name]="mobileMenuOpen ? 'x' : 'menu'" [size]="22"></app-icon>
          </button>
        </div>
      </div>
    </header>
    `
})
export class CareerHeaderComponent {
  @Input() active: 'home' | 'open' | 'portal' | '' = '';
  @Input() profilePictureUrl: string | null = null;
  mobileMenuOpen = false;
  accountMenuOpen = false;

  b: Branding = DEFAULT_BRANDING;

  /** Foto profil yang dimuat bersama (semua halaman), bila halaman tidak memberikannya sendiri. */
  private sharedPhotoUrl: string | null = null;
  private readonly photo = inject(ProfilePhotoService);

  constructor(public auth: TalentAuthService, public i18n: I18nService, private router: Router, private elementRef: ElementRef<HTMLElement>, site: SiteContentService) {
    site.branding().subscribe((branding) => (this.b = branding));
    this.photo.url.pipe(takeUntilDestroyed(inject(DestroyRef))).subscribe((url) => (this.sharedPhotoUrl = url));
    if (auth.authenticated) this.photo.ensure();
  }

  get photoUrl(): string | null {
    return this.profilePictureUrl || this.sharedPhotoUrl;
  }

  /** Menu Lamaran saya: dari halaman lain buka Profil saya di bagian lamaran; bila sudah di sana cukup scroll. */
  goToApplications(event: Event): void {
    this.accountMenuOpen = false;
    const tree = this.router.parseUrl(this.router.url);
    const onPortal = tree.root.children['primary']?.segments.map((s) => s.path).join('/') === 'portal';
    if (onPortal && document.getElementById('my-applications')) {
      event.preventDefault();
      scrollToSectionBelowHeader('my-applications');
    }
  }

  @HostListener('document:click', ['$event'])
  closeMenusOnOutsideClick(event: MouseEvent): void {
    // composedPath still holds the clicked node even if the click re-rendered it (e.g. the menu icon swap).
    if (!event.composedPath().includes(this.elementRef.nativeElement)) {
      this.accountMenuOpen = false;
      this.mobileMenuOpen = false;
    }
  }
  @HostListener('document:keydown.escape')
  closeMenusOnEscape(): void { this.accountMenuOpen = false; this.mobileMenuOpen = false; }
  toggleAccountMenu(): void { this.accountMenuOpen = !this.accountMenuOpen; }
  logout(): void { this.accountMenuOpen = false; this.photo.clear(); this.auth.logout(); }

  /** Bagian landing yang sedang terlihat (scroll-spy); '' = paling atas. */
  private spy = '';
  private spyFrame = 0;
  private navToken = 0;

  /** Gerakan scroll dari pengguna membatalkan koreksi posisi yang tertunda, agar halaman tidak ditarik balik. */
  @HostListener('window:wheel')
  @HostListener('window:touchstart')
  @HostListener('window:mousedown')
  @HostListener('window:keydown')
  cancelPendingAlign(): void { this.navToken++; }

  get sectionActive(): string {
    const tree = this.router.parseUrl(this.router.url);
    const onLanding = !tree.root.children['primary']?.segments.length;
    return onLanding ? this.spy : (tree.fragment || '');
  }

  @HostListener('window:scroll')
  @HostListener('window:resize')
  onScroll(): void {
    if (this.spyFrame) return;
    this.spyFrame = requestAnimationFrame(() => {
      this.spyFrame = 0;
      const headerH = (document.querySelector('.site-header') as HTMLElement | null)?.offsetHeight ?? 72;
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      let current = '';
      for (const id of ['life', 'faq']) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= headerH + window.innerHeight * 0.3) current = id;
      }
      if (atBottom && document.getElementById('faq')) current = 'faq';
      this.spy = current;
    });
  }

  /** Kandidat yang masih login: beranda = Profil saya (atau lanjut isi data). */
  get homeLink(): string {
    if (!this.auth.authenticated) return '/';
    return this.auth.session?.onboardingCompleted === false ? '/onboarding' : '/portal';
  }

  goHome(event: Event): void {
    this.mobileMenuOpen = false;
    this.navToken++;
    if (this.auth.authenticated) return;
    const tree = this.router.parseUrl(this.router.url);
    if (!tree.root.children['primary']?.segments.length) {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (tree.fragment) this.router.navigate(['/'], { replaceUrl: true });
    }
  }

  goToSection(section: 'life' | 'faq'): void {
    this.mobileMenuOpen = false;
    const token = ++this.navToken;
    this.router.navigate(['/'], { fragment: section }).then(() => {
      // Also scroll when the user selects the current fragment again.
      setTimeout(() => {
        document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        // Gambar/konten yang baru dimuat bisa menggeser layout; koreksi posisi setelah scroll selesai.
        setTimeout(() => token === this.navToken && this.alignToSection(section), 700);
        setTimeout(() => token === this.navToken && this.alignToSection(section), 1800);
      }, 40);
    });
  }

  /** Pastikan bagian tujuan menempel tepat di bawah header. */
  private alignToSection(section: string): void {
    const el = document.getElementById(section);
    if (!el) return;
    const header = document.querySelector('.site-header') as HTMLElement | null;
    const delta = el.getBoundingClientRect().top - (header?.offsetHeight ?? 0);
    if (Math.abs(delta) > 2) window.scrollBy({ top: delta, behavior: 'auto' });
  }

  get userInitials(): string {
    return initials(this.auth.session?.fullName);
  }
}
