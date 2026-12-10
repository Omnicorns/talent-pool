import { Component, Input, OnChanges } from '@angular/core';

/** Warna brand Sarinah untuk supergrafik: [latar sel, warna motif]. */
const PALETTE: Array<[string, string]> = [
  ['#c8102e', '#f4e8dc'],
  ['#f4e8dc', '#c8102e'],
  ['#1f1b18', '#c8102e'],
  ['#8e0f24', '#f4e8dc'],
  ['#f4e8dc', '#1f1b18'],
  ['#c8102e', '#1f1b18'],
];
/** Versi gelap untuk latar di belakang teks: kontras rendah agar teks tetap terbaca. */
const DARK_PALETTE: Array<[string, string]> = [
  ['#1f1b18', '#3a2e2a'],
  ['#241e1b', '#4b1a22'],
  ['#1c1816', '#332a26'],
  ['#2a2320', '#1f1b18'],
  ['#1f1b18', '#5a1c26'],
];
const MOTIFS = Array.from({ length: 15 }, (_, i) => `assets/images/supergraphic/motif-${String(i + 1).padStart(2, '0')}.png`);
const CELLS = 96;

interface Cell { bg: string; fg: string; mask: string | null; }

/**
 * Supergrafik Sarinah: susunan petak berwarna brand dengan motif (bunga, harimau, wayang, ornamen).
 * Mengisi seluruh kotak induknya; jumlah petak yang terlihat menyesuaikan lebar layar, jadi tidak pernah melar.
 * Motif dipakai sebagai mask CSS sehingga warnanya bisa diatur bebas.
 */
@Component({
  selector: 'app-supergraphic',
  template: `
  <div class="sg" aria-hidden="true">
    @for (c of cells; track $index) {
      <span class="sg-cell" [style.background]="c.bg">
        @if (c.mask) { <i [style.background]="c.fg" [style.--sg-mask]="c.mask"></i> }
      </span>
    }
  </div>
  `,
  styles: [`
    :host { position: absolute; inset: 0; overflow: hidden; display: block; }
    .sg { display: grid; grid-template-columns: repeat(auto-fill, minmax(var(--sg-size, 128px), 1fr)); }
    .sg-cell { aspect-ratio: 1; display: grid; place-items: center; }
    .sg-cell i { width: 62%; height: 62%; -webkit-mask: var(--sg-mask) center / contain no-repeat; mask: var(--sg-mask) center / contain no-repeat; }
    @media (max-width: 720px) { .sg { --sg-size: 92px; } }
  `],
})
export class SupergraphicComponent implements OnChanges {
  /** Variasi susunan (mis. 1 untuk hero, 2 untuk login) agar tiap halaman tidak sama persis. */
  @Input() seed = 1;
  /** brand = warna penuh (merah, krem, hitam); dark = gelap berkontras rendah untuk latar teks. */
  @Input() tone: 'brand' | 'dark' = 'brand';
  cells: Cell[] = [];

  constructor() { this.build(); }
  ngOnChanges(): void { this.build(); }

  private build(): void {
    // Acak tetap (deterministik) berdasarkan seed, supaya susunan sama setiap kali halaman dibuka.
    let state = (this.seed * 9301 + 49297) % 233280 || 1;
    const rand = () => (state = (state * 9301 + 49297) % 233280) / 233280;
    const out: Cell[] = [];
    const palette = this.tone === 'dark' ? DARK_PALETTE : PALETTE;
    let lastMotif = -1, lastColor = -1;
    for (let i = 0; i < CELLS; i++) {
      let color = Math.floor(rand() * palette.length);
      if (color === lastColor) color = (color + 1 + Math.floor(rand() * (palette.length - 1))) % palette.length;
      let motif = Math.floor(rand() * MOTIFS.length);
      if (motif === lastMotif) motif = (motif + 1) % MOTIFS.length;
      const plain = rand() < 0.14; // beberapa petak polos sebagai ruang napas
      const [bg, fg] = palette[color];
      out.push({ bg, fg, mask: plain ? null : `url("${MOTIFS[motif]}")` });
      lastMotif = motif; lastColor = color;
    }
    this.cells = out;
  }
}
