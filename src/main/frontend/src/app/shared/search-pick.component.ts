import { Component, ElementRef, EventEmitter, HostListener, Input, Output } from '@angular/core';

export interface PickItem { value: string; label: string; hint?: string; }

let seq = 0;

/** Pilihan yang bisa dicari: ketik nama/email, lalu pilih dari daftar. */
@Component({
  selector: 'app-search-pick',
  template: `
  <div class="ss pick">
    <input type="text" role="combobox" autocomplete="off" [attr.aria-label]="label" [placeholder]="placeholder"
      [attr.aria-expanded]="open" [attr.aria-controls]="id" aria-autocomplete="list" [disabled]="disabled"
      [attr.aria-activedescendant]="open && active >= 0 ? id + '-' + active : null"
      [value]="open ? query : selectedLabel" (input)="typed($any($event.target).value)"
      (focus)="openList()" (click)="openList()" (keydown)="keys($event)">
    @if (value && !disabled) {
      <button type="button" class="pick-clear icon-btn" (mousedown)="$event.preventDefault()" (click)="clear()" aria-label="Kosongkan pilihan">×</button>
    }
    @if (open) {
      <ul class="ss-list" [id]="id" role="listbox">
        @for (item of shown; track item.value; let i = $index) {
          <li role="option" [id]="id + '-' + i" [class.on]="i === active" [attr.aria-selected]="item.value === value"
            (mousedown)="$event.preventDefault(); pick(item)" (mousemove)="active = i">
            <span>{{ item.label }}</span>@if (item.hint) {<small>{{ item.hint }}</small>}
          </li>
        }
        @if (!shown.length) {
          <li class="ss-hint" aria-hidden="true">Tidak ditemukan.</li>
        }
      </ul>
    }
  </div>
  `,
  styles: [`
  :host { display: block; }
  .ss { position: relative; }
  .pick input { padding-right: 38px; }
  .pick-clear { position: absolute; right: 4px; top: 50%; transform: translateY(-50%); font-size: 18px; line-height: 1; color: var(--muted, #6b645e); }
  .ss-list { position: absolute; z-index: 30; left: 0; right: 0; top: calc(100% + 4px); margin: 0; padding: 4px; list-style: none; max-height: 300px; overflow-y: auto; background: var(--white, #fff); border: 1px solid var(--line, #e5e0db); border-radius: 12px; box-shadow: 0 14px 32px rgba(31, 27, 24, .14); }
  .ss-list li[role=option] { padding: 8px 12px; border-radius: 8px; font-size: 14.5px; cursor: pointer; line-height: 1.35; display: grid; }
  .ss-list li[role=option] small { font-size: 12.5px; color: var(--muted, #6b645e); }
  .ss-list li.on { background: var(--surface, #f5f3f1); }
  .ss-list li[aria-selected=true] span { font-weight: 650; }
  .ss-hint { padding: 8px 12px 6px; font-size: 13px; color: var(--muted, #6b645e); }
  `],
})
export class SearchPickComponent {
  @Input() items: PickItem[] = [];
  @Input() value: string | null = null;
  @Input() label = 'Pilih';
  @Input() placeholder = 'Ketik untuk mencari';
  @Input() disabled = false;
  @Output() valueChange = new EventEmitter<string | null>();

  readonly id = 'pick-' + (++seq);
  open = false;
  query = '';
  active = 0;

  constructor(private host: ElementRef<HTMLElement>) {}

  get selectedLabel(): string {
    return this.items.find((i) => i.value === this.value)?.label || '';
  }

  get shown(): PickItem[] {
    const q = this.query.trim().toLowerCase();
    const list = q ? this.items.filter((i) => (i.label + ' ' + (i.hint || '')).toLowerCase().includes(q)) : this.items;
    return list.slice(0, 50);
  }

  openList(): void {
    if (this.disabled || this.open) return;
    this.open = true;
    this.query = '';
    this.active = Math.max(0, this.shown.findIndex((i) => i.value === this.value));
  }

  typed(text: string): void {
    this.query = text;
    this.open = true;
    this.active = 0;
  }

  pick(item: PickItem): void {
    this.value = item.value;
    this.valueChange.emit(item.value);
    this.open = false;
    this.query = '';
  }

  clear(): void {
    this.value = null;
    this.valueChange.emit(null);
    this.query = '';
  }

  keys(event: KeyboardEvent): void {
    if (!this.open && (event.key === 'ArrowDown' || event.key === 'Enter')) { this.openList(); event.preventDefault(); return; }
    const list = this.shown;
    if (event.key === 'ArrowDown') { this.active = Math.min(list.length - 1, this.active + 1); event.preventDefault(); }
    else if (event.key === 'ArrowUp') { this.active = Math.max(0, this.active - 1); event.preventDefault(); }
    else if (event.key === 'Enter') { if (list[this.active]) this.pick(list[this.active]); event.preventDefault(); }
    else if (event.key === 'Escape' || event.key === 'Tab') { this.open = false; this.query = ''; }
  }

  @HostListener('document:mousedown', ['$event'])
  outside(event: MouseEvent): void {
    if (this.open && !this.host.nativeElement.contains(event.target as Node)) { this.open = false; this.query = ''; }
  }
}
