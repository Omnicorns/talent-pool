import { Component, EventEmitter, HostListener, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TalentAuthService } from '../core/service/api/talent-auth.service';
import { IconComponent } from './icon.component';
import { PasswordMeterComponent } from './password-meter.component';
import { checkPassword, generatePassword } from './password-policy';
import { apiErrorMessage } from '../core/util/api-error';

/** Ubah password dari Profil saya, dengan pilihan kirim tautan atur ulang bila lupa password saat ini. */
@Component({
  selector: 'app-change-password-dialog',
  imports: [FormsModule, IconComponent, PasswordMeterComponent],
  template: `
  <div class="modal-backdrop" (click)="backdrop($event)">
    <section class="modal pw-modal" role="dialog" aria-modal="true" aria-labelledby="pw-title">
      <header class="drawer-head">
        <h2 id="pw-title">Ubah password</h2>
        <button type="button" class="icon-btn" (click)="close()" aria-label="Tutup"><app-icon name="x"></app-icon></button>
      </header>

      @if (done) {
        <div class="modal-body">
          <div class="alert alert-success" role="status"><app-icon name="check"></app-icon>
            <div><strong>Password berhasil diubah</strong><p>Gunakan password baru saat masuk berikutnya.</p></div>
          </div>
        </div>
        <footer class="modal-foot"><span></span><button type="button" class="btn btn-primary" (click)="close()">Selesai</button></footer>
      } @else {
        <form class="modal-body pw-form" (submit)="$event.preventDefault(); save()">
          <label class="field">Password saat ini
            <span class="password-field">
              <input [type]="show.current ? 'text' : 'password'" [(ngModel)]="current" name="currentPassword" autocomplete="current-password" required>
              <button type="button" class="icon-btn" (click)="show.current = !show.current" [attr.aria-label]="show.current ? 'Sembunyikan password' : 'Tampilkan password'">
                <app-icon [name]="show.current ? 'eye-off' : 'eye'" [size]="18"></app-icon>
              </button>
            </span>
          </label>

          <div class="pw-forgot">
            @if (resetSent) {
              <p class="pw-forgot-sent" role="status"><app-icon name="mail" [size]="16"></app-icon> Tautan atur ulang password telah dikirim ke {{ email }}. Tautan berlaku 30 menit.</p>
            } @else {
              <button type="button" class="link" (click)="sendReset()" [disabled]="sendingReset">{{ sendingReset ? 'Mengirim…' : 'Lupa password saat ini? Kirim tautan atur ulang ke email' }}</button>
            }
          </div>

          <label class="field">Password baru
            <span class="password-field">
              <input [type]="show.next ? 'text' : 'password'" [(ngModel)]="next" name="newPassword" autocomplete="new-password" maxlength="72" required>
              <button type="button" class="icon-btn" (click)="show.next = !show.next" [attr.aria-label]="show.next ? 'Sembunyikan password' : 'Tampilkan password'">
                <app-icon [name]="show.next ? 'eye-off' : 'eye'" [size]="18"></app-icon>
              </button>
            </span>
          </label>
          <div>
            <app-password-meter [password]="next" [email]="email" [fullName]="fullName"></app-password-meter>
            <button type="button" class="btn btn-secondary btn-sm pw-generate" (click)="suggest()">Buat password acak yang kuat</button>
          </div>

          <label class="field">Konfirmasi password baru
            <span class="password-field">
              <input [type]="show.confirm ? 'text' : 'password'" [(ngModel)]="confirm" name="confirmPassword" autocomplete="new-password" maxlength="72" required>
              <button type="button" class="icon-btn" (click)="show.confirm = !show.confirm" [attr.aria-label]="show.confirm ? 'Sembunyikan password' : 'Tampilkan password'">
                <app-icon [name]="show.confirm ? 'eye-off' : 'eye'" [size]="18"></app-icon>
              </button>
            </span>
          </label>
          @if (confirm) {
            <p class="pw-match" [class.ok]="confirm === next" [class.bad]="confirm !== next" aria-live="polite">{{ confirm === next ? 'Password cocok.' : 'Password belum sama.' }}</p>
          }

          @if (error) {
            <div class="alert alert-error" role="alert"><app-icon name="alert"></app-icon><span>{{ error }}</span></div>
          }
          <button type="submit" hidden></button>
        </form>
        <footer class="modal-foot">
          <span></span>
          <div class="button-row">
            <button type="button" class="btn btn-secondary" (click)="close()" [disabled]="saving">Batal</button>
            <button type="button" class="btn btn-primary" (click)="save()" [disabled]="saving">{{ saving ? 'Menyimpan…' : 'Simpan password' }}</button>
          </div>
        </footer>
      }
    </section>
  </div>
  `,
})
export class ChangePasswordDialogComponent {
  @Input() email = '';
  @Input() fullName = '';
  @Output() closed = new EventEmitter<void>();

  current = '';
  next = '';
  confirm = '';
  show = { current: false, next: false, confirm: false };
  saving = false;
  done = false;
  error = '';
  sendingReset = false;
  resetSent = false;

  constructor(private auth: TalentAuthService) {}

  @HostListener('document:keydown.escape')
  close(): void {
    if (!this.saving) this.closed.emit();
  }

  backdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.close();
  }

  suggest(): void {
    this.next = generatePassword();
    this.confirm = this.next;
    this.show.next = true;
  }

  save(): void {
    if (this.saving) return;
    this.error = '';
    if (!this.current) { this.error = 'Isi password saat ini.'; return; }
    const problem = checkPassword(this.next, this.email, this.fullName).problem;
    if (problem) { this.error = problem; return; }
    if (this.next !== this.confirm) { this.error = 'Konfirmasi password tidak sama dengan password baru.'; return; }
    if (this.next === this.current) { this.error = 'Password baru harus berbeda dari password saat ini.'; return; }
    this.saving = true;
    this.auth.changePassword(this.current, this.next).subscribe({
      next: () => { this.saving = false; this.done = true; },
      error: (err) => {
        this.saving = false;
        this.error = apiErrorMessage(err, 'Password belum berhasil diubah. Coba lagi.');
      },
    });
  }

  sendReset(): void {
    if (this.sendingReset || !this.email) return;
    this.sendingReset = true;
    this.error = '';
    this.auth.forgotPassword(this.email).subscribe({
      next: () => { this.sendingReset = false; this.resetSent = true; },
      error: (err) => {
        this.sendingReset = false;
        this.error = apiErrorMessage(err, 'Tautan atur ulang belum terkirim. Coba lagi.');
      },
    });
  }
}
