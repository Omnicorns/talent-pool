import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { TalentPortalService } from './api/talent-portal.service';
import { TalentAuthService } from './api/talent-auth.service';

/**
 * Foto profil kandidat yang sedang login, dimuat sekali dan dipakai bersama
 * oleh header (semua halaman) dan halaman Profil saya.
 */
@Injectable({ providedIn: 'root' })
export class ProfilePhotoService {
  private readonly url$ = new BehaviorSubject<string | null>(null);
  private loadedFor: string | null = null;
  readonly url = this.url$.asObservable();

  constructor(private portal: TalentPortalService, private auth: TalentAuthService) {}

  /** Muat foto bila belum dimuat untuk kandidat yang sedang login. */
  ensure(): void {
    const owner = this.auth.authenticated ? (this.auth.session?.candidateId || this.auth.session?.email || null) : null;
    if (!owner) { this.clear(); return; }
    if (this.loadedFor === owner) return;
    this.loadedFor = owner;
    this.refresh();
  }

  /** Muat ulang, mis. setelah foto diganti. */
  refresh(): void {
    this.portal.profilePicture().subscribe({
      next: (blob) => this.set(blob && blob.size ? URL.createObjectURL(blob) : null),
      error: () => this.set(null),
    });
  }

  clear(): void {
    this.loadedFor = null;
    this.set(null);
  }

  private set(url: string | null): void {
    const old = this.url$.value;
    if (old && old !== url) URL.revokeObjectURL(old);
    this.url$.next(url);
  }
}
