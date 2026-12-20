import { Component, EventEmitter, Input, Output } from '@angular/core';
import { IconComponent } from './icon.component';

/**
 * Kolom unggah dokumen: bila sudah ada file, tampil kartu nama file dengan tombol lihat dan hapus
 * (file tidak langsung ditimpa). Bila kosong, tampil tombol pilih file.
 */
@Component({
  selector: 'app-doc-file',
  imports: [IconComponent],
  template: `
  <div class="doc-file">
    <span class="doc-file-label">{{ label }}@if (required) { <span> *</span> }@if (optional) { <span class="opt"> (opsional)</span> }</span>
    @if (name) {
      <div class="doc-file-card">
        <app-icon name="file" [size]="18"></app-icon>
        <span class="doc-file-name"><strong>{{ name }}</strong>@if (pending) {<small>Belum disimpan</small>}</span>
        <button type="button" class="icon-btn" (click)="preview.emit()" [attr.aria-label]="'Lihat ' + label" title="Lihat"><app-icon name="eye" [size]="17"></app-icon></button>
        <button type="button" class="icon-btn danger" (click)="remove.emit()" [attr.aria-label]="'Hapus ' + label" title="Hapus"><app-icon name="trash" [size]="17"></app-icon></button>
      </div>
    } @else {
      <label class="doc-file-pick">
        <input type="file" [accept]="accept" [attr.aria-label]="label" (change)="pick.emit($event)">
        <app-icon name="upload" [size]="18"></app-icon>
        <span><strong>Pilih file</strong><small>{{ hint }}</small></span>
      </label>
    }
  </div>
  `,
})
export class DocFileComponent {
  @Input() label = '';
  @Input() name = '';
  @Input() required = false;
  @Input() optional = false;
  /** File dipilih tapi belum tersimpan di server. */
  @Input() pending = false;
  @Input() hint = 'PDF, JPG, atau PNG · maksimal 2 MB';
  @Input() accept = '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png';
  @Output() pick = new EventEmitter<Event>();
  @Output() preview = new EventEmitter<void>();
  @Output() remove = new EventEmitter<void>();
}
