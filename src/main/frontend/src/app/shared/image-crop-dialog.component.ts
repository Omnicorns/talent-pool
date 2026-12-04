import { Component, EventEmitter, HostListener, Input, OnDestroy, OnInit, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IconComponent } from './icon.component';

const VIEW = 300;      // ukuran area potong di layar (px)
const OUTPUT = 600;    // ukuran hasil (px, persegi)

/**
 * Memotong foto profil menjadi persegi: geser foto untuk mengatur posisi, slider untuk zoom.
 * Hasilnya JPEG 600×600 yang dikirim lewat (cropped).
 */
@Component({
  selector: 'app-image-crop-dialog',
  imports: [FormsModule, IconComponent],
  template: `
  <div class="modal-backdrop crop-backdrop" (click)="$event.target === $event.currentTarget && cancel()">
    <section class="modal crop-modal" role="dialog" aria-modal="true" aria-labelledby="crop-title">
      <header class="drawer-head">
        <div>
          <h2 id="crop-title">Atur foto profil</h2>
          <p>Geser foto untuk mengatur posisi, lalu atur zoom.</p>
        </div>
        <button type="button" class="icon-btn" (click)="cancel()" aria-label="Tutup"><app-icon name="x"></app-icon></button>
      </header>
      <div class="modal-body crop-body">
        <div class="crop-stage" [style.width.px]="view" [style.height.px]="view"
          (pointerdown)="startDrag($event)" (pointermove)="drag($event)" (pointerup)="endDrag($event)" (pointercancel)="endDrag($event)"
          (wheel)="wheel($event)" tabindex="0" (keydown)="nudge($event)" aria-label="Area potong foto. Gunakan tombol panah untuk menggeser.">
          @if (src) {
            <img [src]="src" alt="" draggable="false" (load)="loaded($event)"
              [style.width.px]="naturalW * scale" [style.height.px]="naturalH * scale"
              [style.transform]="'translate(' + x + 'px,' + y + 'px)'">
          }
          <span class="crop-ring" aria-hidden="true"></span>
        </div>
        <label class="crop-zoom">
          <app-icon name="minus" [size]="16"></app-icon>
          <input type="range" min="1" max="4" step="0.01" [ngModel]="zoom" (ngModelChange)="setZoom($event)" aria-label="Zoom">
          <app-icon name="plus" [size]="16"></app-icon>
        </label>
      </div>
      <footer class="modal-foot">
        <span></span>
        <div class="button-row">
          <button type="button" class="btn btn-secondary" (click)="cancel()">Batal</button>
          <button type="button" class="btn btn-primary" (click)="confirm()" [disabled]="!ready || saving">{{ saving ? 'Memproses…' : 'Pakai foto ini' }}</button>
        </div>
      </footer>
    </section>
  </div>
  `,
})
export class ImageCropDialogComponent implements OnInit, OnDestroy {
  @Input({ required: true }) file!: File;
  @Output() cropped = new EventEmitter<File>();
  @Output() cancelled = new EventEmitter<void>();

  readonly view = VIEW;
  src = '';
  naturalW = 0;
  naturalH = 0;
  zoom = 1;
  scale = 1;
  x = 0;
  y = 0;
  ready = false;
  saving = false;
  private image?: HTMLImageElement;
  private baseScale = 1;
  private dragFrom: { px: number; py: number; x: number; y: number } | null = null;

  ngOnInit(): void { this.src = URL.createObjectURL(this.file); }
  ngOnDestroy(): void { if (this.src) URL.revokeObjectURL(this.src); }

  loaded(event: Event): void {
    this.image = event.target as HTMLImageElement;
    this.naturalW = this.image.naturalWidth;
    this.naturalH = this.image.naturalHeight;
    // Skala awal: foto menutupi seluruh area potong.
    this.baseScale = VIEW / Math.min(this.naturalW, this.naturalH);
    this.scale = this.baseScale;
    this.x = (VIEW - this.naturalW * this.scale) / 2;
    this.y = (VIEW - this.naturalH * this.scale) / 2;
    this.ready = true;
  }

  setZoom(value: number): void {
    const next = Math.min(4, Math.max(1, Number(value)));
    const old = this.scale;
    this.zoom = next;
    this.scale = this.baseScale * next;
    // Zoom ke tengah area potong.
    const cx = VIEW / 2;
    this.x = cx - (cx - this.x) * (this.scale / old);
    this.y = cx - (cx - this.y) * (this.scale / old);
    this.clamp();
  }

  wheel(event: WheelEvent): void {
    event.preventDefault();
    this.setZoom(this.zoom - event.deltaY * 0.002);
  }

  startDrag(event: PointerEvent): void {
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    this.dragFrom = { px: event.clientX, py: event.clientY, x: this.x, y: this.y };
  }

  drag(event: PointerEvent): void {
    if (!this.dragFrom) return;
    this.x = this.dragFrom.x + event.clientX - this.dragFrom.px;
    this.y = this.dragFrom.y + event.clientY - this.dragFrom.py;
    this.clamp();
  }

  endDrag(event: PointerEvent): void {
    this.dragFrom = null;
    (event.currentTarget as HTMLElement).releasePointerCapture?.(event.pointerId);
  }

  nudge(event: KeyboardEvent): void {
    const step = event.shiftKey ? 20 : 5;
    const moves: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    this.x += move[0];
    this.y += move[1];
    this.clamp();
  }

  /** Foto selalu menutupi area potong (tidak ada bagian kosong). */
  private clamp(): void {
    const w = this.naturalW * this.scale;
    const h = this.naturalH * this.scale;
    this.x = Math.min(0, Math.max(VIEW - w, this.x));
    this.y = Math.min(0, Math.max(VIEW - h, this.y));
  }

  @HostListener('document:keydown.escape')
  cancel(): void { this.cancelled.emit(); }

  confirm(): void {
    if (!this.image || this.saving) return;
    this.saving = true;
    const canvas = document.createElement('canvas');
    canvas.width = OUTPUT;
    canvas.height = OUTPUT;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, OUTPUT, OUTPUT);
    const sx = -this.x / this.scale;
    const sy = -this.y / this.scale;
    const size = VIEW / this.scale;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.image, sx, sy, size, size, 0, 0, OUTPUT, OUTPUT);
    // Sinkron (toDataURL) agar tampilan langsung diperbarui setelah klik.
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    const bytes = atob(dataUrl.split(',')[1]);
    const buffer = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) buffer[i] = bytes.charCodeAt(i);
    const name = (this.file.name.replace(/\.[^.]+$/, '') || 'foto-profil') + '.jpg';
    this.saving = false;
    this.cropped.emit(new File([buffer], name, { type: 'image/jpeg' }));
  }
}
