import { Component, EventEmitter, HostListener, Input, Output } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { IconComponent } from './icon.component';

export interface FilePreview { url: string; name: string; type: string; }

/** Pratinjau dokumen (PDF/gambar) di dalam halaman, dengan tombol unduh. */
@Component({
  selector: 'app-file-preview-dialog',
  imports: [IconComponent],
  template: `
  <div class="modal-backdrop file-preview-backdrop" (click)="$event.target === $event.currentTarget && closed.emit()">
    <section class="modal file-preview" role="dialog" aria-modal="true" aria-labelledby="file-preview-title">
      <header class="drawer-head">
        <h2 id="file-preview-title">{{ file.name }}</h2>
        <div class="button-row">
          <a class="btn btn-secondary btn-sm" [href]="safeUrl" [download]="file.name"><app-icon name="download" [size]="16"></app-icon> Unduh</a>
          <button type="button" class="icon-btn" (click)="closed.emit()" aria-label="Tutup"><app-icon name="x"></app-icon></button>
        </div>
      </header>
      <div class="file-preview-body">
        @if (isImage) {
          <img [src]="safeUrl" [alt]="file.name">
        } @else if (isPdf) {
          <iframe [src]="frameUrl" [title]="file.name"></iframe>
        } @else {
          <p class="muted">Pratinjau tidak tersedia untuk jenis file ini. Silakan unduh untuk membukanya.</p>
        }
      </div>
    </section>
  </div>
  `,
})
export class FilePreviewDialogComponent {
  @Output() closed = new EventEmitter<void>();
  safeUrl: SafeResourceUrl = '';
  frameUrl: SafeResourceUrl = '';
  isImage = false;
  isPdf = false;
  file!: FilePreview;

  constructor(private sanitizer: DomSanitizer) {}

  @Input({ required: true }) set preview(value: FilePreview) {
    this.file = value;
    const type = (value.type || '').toLowerCase();
    const name = value.name.toLowerCase();
    this.isImage = type.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/.test(name);
    this.isPdf = type === 'application/pdf' || name.endsWith('.pdf');
    this.safeUrl = this.sanitizer.bypassSecurityTrustUrl(value.url);
    this.frameUrl = this.sanitizer.bypassSecurityTrustResourceUrl(value.url);
  }

  @HostListener('document:keydown.escape')
  onEscape(): void { this.closed.emit(); }
}
