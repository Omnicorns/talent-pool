
import { Component, Input } from '@angular/core';

type Block = { kind: 'h' | 'p'; text: string } | { kind: 'ul' | 'ol'; items: string[] };

/**
 * Menampilkan teks bebas (mis. deskripsi lowongan) dengan rapi: baris baru dipertahankan,
 * baris berakhiran ":" jadi sub-judul, dan baris bernomor / berawalan "-" jadi daftar.
 */
@Component({
    selector: 'app-rich-text',
    imports: [],
    template: `
    @if (!blocks.length && fallback) {
      <p class="rt-p">{{ fallback }}</p>
    }
    @for (b of blocks; track b) {
      @switch (b.kind) {
        @case ('h') {
          <h3 class="rt-h">{{ $any(b).text }}</h3>
        }
        @case ('p') {
          <p class="rt-p">{{ $any(b).text }}</p>
        }
        @case ('ul') {
          <ul class="rt-list">@for (i of $any(b).items; track i) {
            <li>{{ i }}</li>
          }</ul>
        }
        @case ('ol') {
          <ol class="rt-list">@for (i of $any(b).items; track i) {
            <li>{{ i }}</li>
          }</ol>
        }
      }
    }
    `,
    styles: [`
    :host { display: block; }
    .rt-h { margin: 18px 0 6px; font-size: 1.02em; font-weight: 700; }
    .rt-h:first-child { margin-top: 0; }
    .rt-p { margin: 0 0 10px; }
    .rt-list { margin: 0 0 12px; padding-left: 22px; }
    .rt-list li { margin: 0 0 6px; padding-left: 2px; }
  `]
})
export class RichTextComponent {
  blocks: Block[] = [];

  @Input() set text(value: string | null | undefined) { this.blocks = parse(value || ''); }
  /** Teks pengganti bila deskripsi kosong (atau hanya berisi sub-judul template tanpa isi). */
  @Input() fallback = '';
}

export function parse(raw: string): Block[] {
  const out: Block[] = [];
  const lines = raw.replace(/\r/g, '').split('\n').map((l) => l.trim());
  let list: { kind: 'ul' | 'ol'; items: string[] } | null = null;
  const flush = () => { list = null; };
  for (const line of lines) {
    if (!line) { flush(); continue; }
    // Penanda daftar tanpa isi dari template ("-", "1.") diabaikan.
    if (/^([-•*–]|\d{1,2}[.)])$/.test(line)) continue;
    const num = /^\d{1,2}[.)]\s+(.*)$/.exec(line);
    const dot = /^[-•*–]\s+(.*)$/.exec(line);
    if (num || dot) {
      const kind = num ? 'ol' : 'ul';
      if (!list || list.kind !== kind) { list = { kind, items: [] }; out.push(list); }
      list.items.push((num || dot)![1]);
      continue;
    }
    flush();
    out.push(/^[^.!?]{2,70}:$/.test(line) ? { kind: 'h', text: line.slice(0, -1) } : { kind: 'p', text: line });
  }
  // Sub-judul yang tidak punya isi di bawahnya tidak ditampilkan.
  return out.filter((b, i) => b.kind !== 'h' || (i + 1 < out.length && out[i + 1].kind !== 'h'));
}

/** Sub-judul (mis. dari template) yang belum punya isi di bawahnya. */
export function emptySections(raw: string): string[] {
  const empty: string[] = [];
  let heading: string | null = null;
  let filled = false;
  for (const line of raw.replace(/\r/g, '').split('\n').map((l) => l.trim())) {
    if (!line || /^([-•*–]|\d{1,2}[.)])$/.test(line)) continue;
    if (/^[^.!?]{2,70}:$/.test(line)) {
      if (heading && !filled) empty.push(heading);
      heading = line.slice(0, -1);
      filled = false;
    } else {
      filled = true;
    }
  }
  if (heading && !filled) empty.push(heading);
  return empty;
}
