import { inject } from '@angular/core';
import { Component, OnDestroy } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TalentAuthService } from '../../core/service/api/talent-auth.service';
import { Branding, DEFAULT_BRANDING, SiteContentService } from '../../core/service/api/site-content.service';
import { PasswordMeterComponent } from '../../shared/password-meter.component';
import { checkPassword, generatePassword } from '../../shared/password-policy';
import { IconComponent } from '../../shared/icon.component';
import { highlightRequired } from '../../shared/required-fields';

import { SupergraphicComponent } from '../../shared/supergraphic.component';
import { apiErrorMessage } from '../../core/util/api-error';
@Component({
    selector: 'app-candidate-auth',
    imports: [FormsModule, RouterLink, IconComponent, PasswordMeterComponent, SupergraphicComponent],
    template: `
    <main class="auth">
      <section class="auth-aside" [class.is-supergraphic]="b.visual.mode === 'supergraphic'">
        @if (b.visual.mode === 'supergraphic') {
          <app-supergraphic [seed]="7"></app-supergraphic>
        } @else {
          <img class="bg" [src]="b.loginImage" alt="">
        }
        <div>
          <h1>{{ b.login.title }}</h1>
          <p>{{ b.login.subtitle }}</p>
        </div>
      </section>
    
      <section class="auth-main">
        <a routerLink="/" class="auth-main-logo" aria-label="Beranda Sarinah Karier"><img [src]="b.brandLogo" alt="Sarinah"></a>
        <div class="auth-card">
          <a routerLink="/" class="back-link"><app-icon name="arrow-left" [size]="16"></app-icon> Kembali ke beranda</a>
    
          @if (pendingEmail) {
            <div class="check-email" role="status">
              <span class="check-email-icon"><app-icon name="mail" [size]="28"></app-icon></span>
              <h2>Cek email Anda</h2>
              <p>{{ pendingMessage }}</p>
              <p class="muted">Klik link di email tersebut untuk mengaktifkan akun. Link berlaku 24 jam.</p>
              <button type="button" class="btn btn-secondary btn-block" (click)="resend(pendingEmail)" [disabled]="resending || cooldown > 0">
                {{ resending ? 'Mengirim…' : cooldown > 0 ? 'Kirim ulang dalam ' + cooldown + ' detik' : 'Kirim ulang email verifikasi' }}
              </button>
              @if (info) {
                <p class="alert alert-success" role="status"><app-icon name="check"></app-icon><span>{{ info }}</span></p>
              }
              @if (error) {
                <p class="alert alert-error" role="alert"><app-icon name="alert"></app-icon><span>{{ error }}</span></p>
              }
              <button type="button" class="btn btn-ghost btn-block" (click)="backToLogin()">Sudah verifikasi? Masuk</button>
            </div>
          } @else {
            <div class="segmented" role="tablist" aria-label="Pilih masuk atau daftar">
              <button type="button" role="tab" [attr.aria-selected]="mode === 'login'" [class.active]="mode === 'login'" (click)="mode = 'login'; error = ''; unverifiedEmail = ''">Masuk</button>
              <button type="button" role="tab" [attr.aria-selected]="mode === 'register'" [class.active]="mode === 'register'" (click)="mode = 'register'; error = ''; unverifiedEmail = ''">Daftar</button>
            </div>
            @if (mode === 'login') {
              <div>
                <h2>Masuk ke akun Anda</h2>
                <p>Gunakan email dan password akun kandidat.</p>
              </div>
            }
            @if (mode === 'register') {
              <div>
                <h2>Buat akun kandidat</h2>
                <p>Satu akun untuk profil Talent Pool dan semua lamaran Anda.</p>
              </div>
            }
            @if (mode === 'login') {
              <form class="form-stack" (ngSubmit)="login()">
                <label class="field" data-required>Email
                  <span class="lead-field"><app-icon name="mail" [size]="18"></app-icon><input type="email" [(ngModel)]="email" name="email" autocomplete="email" placeholder="nama@email.com" required></span>
                </label>
                <label class="field" data-required>Password
                  <span class="password-field lead-field"><app-icon name="shield" [size]="18"></app-icon>
                  <input [type]="showPassword ? 'text' : 'password'" placeholder="Masukkan password" [(ngModel)]="password" name="password" autocomplete="current-password" minlength="8" required>
                  <button type="button" class="icon-btn" (click)="showPassword = !showPassword" [attr.aria-label]="showPassword ? 'Sembunyikan password' : 'Tampilkan password'">
                    <app-icon [name]="showPassword ? 'eye-off' : 'eye'"></app-icon>
                  </button>
                </span>
              </label>
              <div class="auth-row"><a class="link" routerLink="/forgot-password">Lupa password?</a></div>
              <button class="btn btn-primary btn-lg btn-block" [disabled]="loading">{{ loading ? 'Memproses…' : 'Masuk' }}</button>
            </form>
          }
          @if (mode === 'register') {
            <form class="form-stack" (ngSubmit)="requestRegister()">
              <label class="field" data-required>Nama lengkap
                <span class="lead-field"><app-icon name="users" [size]="18"></app-icon><input [(ngModel)]="fullName" name="fullName" autocomplete="name" placeholder="Masukkan nama lengkap Anda" required></span>
              </label>
              <div class="form-grid">
                <label class="field" data-required>Email
                  <span class="lead-field"><app-icon name="mail" [size]="18"></app-icon><input type="email" [(ngModel)]="email" name="registerEmail" autocomplete="email" placeholder="nama@email.com" required></span>
                </label>
                <label class="field" data-required>Nomor WhatsApp
                  <span class="lead-field"><app-icon name="phone" [size]="18"></app-icon><input type="tel" [(ngModel)]="phone" name="phone" autocomplete="tel" inputmode="numeric" placeholder="08xxxxxxxxxx" required></span>
                </label>
              </div>
              <label class="field" data-required>Password
                <span class="password-field lead-field"><app-icon name="shield" [size]="18"></app-icon>
                <input [type]="showPassword ? 'text' : 'password'" placeholder="Buat password yang unik" [(ngModel)]="password" name="registerPassword" autocomplete="new-password" minlength="10" maxlength="72" required>
                <button type="button" class="icon-btn" (click)="showPassword = !showPassword" [attr.aria-label]="showPassword ? 'Sembunyikan password' : 'Tampilkan password'">
                  <app-icon [name]="showPassword ? 'eye-off' : 'eye'"></app-icon>
                </button>
              </span>
              <app-password-meter [password]="password" [email]="email" [fullName]="fullName"></app-password-meter>
              <button type="button" class="btn btn-secondary btn-sm pw-generate" (click)="suggestPassword()">Buat password acak yang kuat</button>
            </label>
            <label class="field" data-required>Konfirmasi password
              <span class="password-field lead-field"><app-icon name="shield" [size]="18"></app-icon>
              <input [type]="showConfirm ? 'text' : 'password'" placeholder="Ketik ulang password" [(ngModel)]="confirmPassword" name="confirmRegisterPassword" autocomplete="new-password" maxlength="72" required [attr.aria-invalid]="confirmPassword && confirmPassword !== password ? 'true' : null">
              <button type="button" class="icon-btn" (click)="showConfirm = !showConfirm" [attr.aria-label]="showConfirm ? 'Sembunyikan konfirmasi password' : 'Tampilkan konfirmasi password'">
                <app-icon [name]="showConfirm ? 'eye-off' : 'eye'"></app-icon>
              </button>
            </span>
            @if (confirmPassword) {
              <p class="pw-match" [class.ok]="confirmPassword === password" [class.bad]="confirmPassword !== password" aria-live="polite">{{ confirmPassword === password ? 'Password cocok.' : 'Password belum sama.' }}</p>
            }
          </label>
          <label class="check"><input type="checkbox" [(ngModel)]="termsAccepted" name="termsAccepted"> Saya menyetujui penggunaan data saya untuk proses rekrutmen.</label>
          <button class="btn btn-primary btn-lg btn-block" [disabled]="loading">{{ loading ? 'Memproses…' : 'Buat akun' }}</button>
        </form>
      }
      @if (mode === 'login') {
        <p class="switch-mode">Belum punya akun? <button type="button" class="link" (click)="mode = 'register'; error = ''; unverifiedEmail = ''">Daftar di sini <app-icon name="arrow-up-right" [size]="14"></app-icon></button></p>
      }
      @if (mode === 'register') {
        <p class="switch-mode">Sudah punya akun? <button type="button" class="link" (click)="mode = 'login'; error = ''; unverifiedEmail = ''">Masuk <app-icon name="arrow-up-right" [size]="14"></app-icon></button></p>
      }
      @if (error) {
        <div class="alert alert-error" role="alert"><app-icon name="alert"></app-icon><span>{{ error }}</span></div>
      }
      @if (unverifiedEmail) {
        <div class="alert alert-info" role="status">
          <app-icon name="mail"></app-icon>
          <div>
            <p>Belum menerima email? Kami bisa mengirim ulang link verifikasi ke <span style="font-weight: 650">{{ unverifiedEmail }}</span>.</p>
            <button type="button" class="btn btn-secondary btn-sm" style="margin-top: 8px" (click)="resend(unverifiedEmail)" [disabled]="resending || cooldown > 0">
              {{ resending ? 'Mengirim…' : cooldown > 0 ? 'Kirim ulang dalam ' + cooldown + ' detik' : 'Kirim ulang email verifikasi' }}
            </button>
            @if (info) {
              <p style="margin-top: 8px">{{ info }}</p>
            }
          </div>
        </div>
      }
    }
    
    </div>
    </section>
    
    @if (termsModalOpen) {
      <div class="modal-backdrop" (click)="closeTermsOnBackdrop($event)">
        <section class="modal" role="dialog" aria-modal="true" aria-labelledby="terms-title">
          <header class="drawer-head">
            <div>
              <h2 id="terms-title">Syarat penggunaan data untuk rekrutmen</h2>
              <p>Mohon dibaca sebelum membuat akun.</p>
            </div>
            <button type="button" class="icon-btn" (click)="closeTermsModal()" aria-label="Tutup"><app-icon name="x"></app-icon></button>
          </header>
          <div class="modal-body">
            <p>
              Dengan menyetujui syarat dan ketentuan ini, Anda memberikan izin kepada
              <strong>PT Sarinah (Persero)</strong> untuk memproses data pribadi Anda
              yang telah dikirimkan sehubungan dengan proses rekrutmen. Berikut adalah ketentuan penggunaannya:
            </p>
            <h3>1. Data yang dikumpulkan</h3>
            <p>Kami dapat mengumpulkan dan memproses informasi pribadi Anda, termasuk namun tidak terbatas pada:</p>
            <ul>
              <li>Nama lengkap.</li>
              <li>Informasi kontak seperti alamat email, nomor telepon, dan alamat rumah.</li>
              <li>Data profesional seperti riwayat pendidikan, pengalaman kerja, sertifikasi, dan keahlian.</li>
              <li>Dokumen yang relevan seperti CV, portofolio, dan surat lamaran.</li>
            </ul>
            <h3>2. Tujuan penggunaan data</h3>
            <p>Data Anda akan digunakan untuk:</p>
            <ul>
              <li>Menilai kecocokan Anda dengan posisi pekerjaan yang dilamar.</li>
              <li>Menghubungi Anda selama proses rekrutmen.</li>
              <li>Menyimpan informasi untuk pertimbangan pada lowongan pekerjaan lain yang relevan, jika diizinkan.</li>
            </ul>
            <h3>3. Penyimpanan data</h3>
            <p>
              Data Anda akan disimpan selama 2 tahun setelah akhir proses rekrutmen, kecuali jika Anda meminta
              penghapusan lebih awal. Data akan dihapus atau dianonimkan jika tidak lagi diperlukan.
            </p>
            <h3>4. Pembagian data</h3>
            <p>Data Anda dapat dibagikan dengan pihak yang terkait dengan proses rekrutmen, termasuk:</p>
            <ul>
              <li>Tim rekrutmen internal atau konsultan rekrutmen pihak ketiga.</li>
            </ul>
            <p>
              Kami tidak akan menjual atau memberikan data Anda kepada pihak lain untuk tujuan pemasaran tanpa
              persetujuan Anda.
            </p>
            <h3>5. Hak Anda</h3>
            <p>Anda memiliki hak sebagai berikut:</p>
            <ul>
              <li><strong>Hak Akses:</strong> meminta salinan data pribadi yang kami simpan.</li>
              <li><strong>Hak Koreksi:</strong> memperbaiki data pribadi yang tidak akurat.</li>
              <li><strong>Hak Penghapusan:</strong> meminta penghapusan data pribadi Anda dalam batas hukum yang berlaku.</li>
              <li><strong>Hak Keberatan:</strong> menarik persetujuan kapan saja tanpa memengaruhi sahnya pemrosesan sebelum penarikan.</li>
            </ul>
            <p>Permintaan terkait hak Anda dapat diajukan melalui email atau nomor kontak perusahaan.</p>
            <h3>6. Keamanan data</h3>
            <p>
              Kami berkomitmen untuk melindungi data pribadi Anda dengan menerapkan langkah-langkah keamanan fisik,
              teknis, dan administratif sesuai standar industri.
            </p>
            <h3>7. Persetujuan</h3>
            <p>Dengan mengirimkan aplikasi Anda, Anda menyatakan bahwa:</p>
            <ul>
              <li>Data yang diberikan adalah benar dan akurat.</li>
              <li>Anda memberikan persetujuan kepada Perusahaan untuk memproses data pribadi Anda sebagaimana diuraikan dalam syarat dan ketentuan ini.</li>
            </ul>
            <h3>8. Perubahan kebijakan</h3>
            <p>
              Kami dapat memperbarui kebijakan ini sewaktu-waktu. Anda akan diberitahu melalui email atau
              pengumuman di situs web kami mengenai perubahan tersebut.
            </p>
            <p>
              PT Sarinah (Persero) berkomitmen mematuhi ketentuan
              <strong>Undang-Undang Nomor 27 Tahun 2022 tentang Perlindungan Data Pribadi</strong>.
            </p>
          </div>
          <footer class="modal-foot">
            <label class="check">
              <input type="checkbox" [(ngModel)]="termsConfirmed" name="termsConfirmed">
              <span>Saya telah membaca dan menyetujui syarat ini.</span>
            </label>
            <div class="button-row">
              <button type="button" class="btn btn-secondary" (click)="closeTermsModal()" [disabled]="loading">Batal</button>
              <button type="button" class="btn btn-primary" (click)="confirmTermsAndRegister()" [disabled]="!termsConfirmed || loading">
                {{ loading ? 'Membuat akun…' : 'Setuju & buat akun' }}
              </button>
            </div>
          </footer>
        </section>
      </div>
    }
    </main>
    `
})
export class CandidateAuthComponent implements OnDestroy {
  b: Branding = DEFAULT_BRANDING;
  private readonly brandingSub = inject(SiteContentService).branding().subscribe((branding) => (this.b = branding));
  mode: 'login' | 'register' = location.pathname.endsWith('/register') ? 'register' : 'login';
  fullName = '';
  email = '';
  phone = '';
  password = '';
  termsAccepted = false;
  termsModalOpen = false;
  termsConfirmed = false;
  showPassword = false;
  showConfirm = false;
  confirmPassword = '';
  loading = false;
  error = '';
  returnUrl = '/portal';
  /** Email yang baru didaftarkan dan menunggu verifikasi. */
  pendingEmail = '';
  pendingMessage = '';
  /** Email yang ditolak login karena belum diverifikasi. */
  unverifiedEmail = '';
  info = '';
  resending = false;
  cooldown = 0;
  private cooldownTimer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private auth: TalentAuthService,
    private router: Router,
    private route: ActivatedRoute
  ) {
    const requested = this.route.snapshot.queryParamMap.get('returnUrl');
    if (requested && requested.startsWith('/') && !requested.startsWith('//')) {
      this.returnUrl = requested;
    }
    // Sudah login (mis. tautan dibuka di tab baru): langsung ke tujuan.
    if (this.auth.authenticated) {
      const target = this.auth.session?.onboardingCompleted === false ? '/onboarding' : this.returnUrl;
      this.router.navigateByUrl(target, { replaceUrl: true });
    }
  }

  ngOnDestroy(): void {
    if (this.cooldownTimer) clearInterval(this.cooldownTimer);
  }

  login(): void {
    this.error = '';
    this.info = '';
    this.unverifiedEmail = '';
    if (!this.email.trim() || !this.password) {
      this.error = 'Email dan password wajib diisi.';
      highlightRequired(document.querySelector<HTMLElement>('form'));
      return;
    }
    this.loading = true;
    this.auth.login(this.email.trim().toLowerCase(), this.password).subscribe({
      next: (session) => {
        this.loading = false;
        if (session.onboardingCompleted === false) {
          this.router.navigate(['/onboarding'], { queryParams: { returnUrl: this.returnUrl } });
          return;
        }
        this.router.navigateByUrl(this.returnUrl);
      },
      error: (error) => {
        this.loading = false;
        if (error?.status === 403 && error?.error?.code === 'EMAIL_NOT_VERIFIED') {
          this.unverifiedEmail = this.email.trim().toLowerCase();
          this.error = apiErrorMessage(error, 'Email Anda belum diverifikasi.');
          return;
        }
        this.error = apiErrorMessage(error, 'Email atau password tidak sesuai.');
      },
    });
  }

  suggestPassword(): void {
    this.password = generatePassword();
    this.confirmPassword = this.password;
    this.showPassword = true;
    this.showConfirm = true;
  }

  requestRegister(): void {
    this.error = '';

    if (!this.fullName.trim() || !this.email.trim() || !this.phone.trim() || !this.password || !this.confirmPassword) {
      this.error = 'Nama lengkap, email, WhatsApp, dan password wajib diisi.';
      highlightRequired(document.querySelector<HTMLElement>('.auth-panel form, form'));
      return;
    }

    const passwordProblem = checkPassword(this.password, this.email, this.fullName).problem;
    if (passwordProblem) {
      this.error = passwordProblem;
      return;
    }

    if (this.password !== this.confirmPassword) {
      this.error = 'Konfirmasi password tidak sama dengan password.';
      return;
    }

    if (!this.termsAccepted) {
      this.error = 'Persetujuan penggunaan data wajib dicentang.';
      return;
    }

    this.termsConfirmed = false;
    this.termsModalOpen = true;
  }

  closeTermsModal(): void {
    if (this.loading) return;
    this.termsModalOpen = false;
    this.termsConfirmed = false;
  }

  closeTermsOnBackdrop(event: MouseEvent): void {
    if ((event.target as HTMLElement).classList.contains('terms-modal-backdrop')) {
      this.closeTermsModal();
    }
  }

  confirmTermsAndRegister(): void {
    if (!this.termsConfirmed || this.loading) return;

    this.error = '';
    this.loading = true;

    this.auth.register({
      fullName: this.fullName.trim(),
      email: this.email.trim().toLowerCase(),
      phone: this.phone.trim(),
      password: this.password,
      termsAccepted: true,
    }).subscribe({
      next: (result) => {
        this.loading = false;
        this.termsModalOpen = false;
        if (result.verificationRequired) {
          this.info = '';
          this.pendingEmail = result.email;
          this.pendingMessage = result.message;
          this.password = '';
          this.confirmPassword = '';
          this.error = result.emailSent ? '' : 'Email belum terkirim. Tekan tombol kirim ulang di bawah.';
          return;
        }
        const session = result.auth;
        if (!session || session.onboardingCompleted === false) {
          this.router.navigate(['/onboarding'], { queryParams: { returnUrl: this.returnUrl } });
          return;
        }
        this.router.navigateByUrl(this.returnUrl);
      },
      error: (error) => {
        this.error = apiErrorMessage(error, 'Akun belum berhasil dibuat. Periksa data Anda, lalu coba lagi.');
        this.loading = false;
        this.termsModalOpen = false;
        this.termsConfirmed = false;
      },
    });
  }

  resend(email: string): void {
    if (this.resending || this.cooldown > 0) return;
    this.error = '';
    this.info = '';
    this.resending = true;
    this.auth.resendVerification(email).subscribe({
      next: (response) => {
        this.resending = false;
        this.info = response.message;
        this.startCooldown(60);
      },
      error: (error) => {
        this.resending = false;
        this.error = apiErrorMessage(error, 'Email verifikasi belum bisa dikirim. Coba lagi beberapa saat lagi.');
      },
    });
  }

  backToLogin(): void {
    this.email = this.pendingEmail;
    this.pendingEmail = '';
    this.mode = 'login';
    this.error = '';
    this.info = '';
  }

  private startCooldown(seconds: number): void {
    this.cooldown = seconds;
    if (this.cooldownTimer) clearInterval(this.cooldownTimer);
    this.cooldownTimer = setInterval(() => {
      this.cooldown -= 1;
      if (this.cooldown <= 0 && this.cooldownTimer) {
        clearInterval(this.cooldownTimer);
        this.cooldownTimer = null;
      }
    }, 1000);
  }
}
