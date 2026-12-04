import { translate } from '../core/i18n/translator';

/**
 * Menandai kolom wajib yang masih kosong di dalam sebuah formulir: kolomnya diberi garis merah dan
 * pesan "Wajib diisi" di bawahnya. Kolom wajib dikenali dari tanda * pada labelnya
 * (teks "*" atau <span class="req">), atau atribut data-required.
 *
 * Pesan hilang sendiri begitu kolom diisi.
 */
const FIELD_SELECTOR = '.field, app-doc-file';
const MSG_CLASS = 'field-required-msg';
const watched = new WeakSet<HTMLElement>();

export function highlightRequired(root: HTMLElement | null | undefined, scroll = true): number {
  if (!root) return 0;
  watch(root);
  let first: HTMLElement | null = null;
  let count = 0;
  root.querySelectorAll<HTMLElement>(FIELD_SELECTOR).forEach((field) => {
    if (!isRequired(field) || !isVisible(field)) return;
    const empty = isEmpty(field);
    mark(field, empty);
    if (empty) {
      count++;
      first ??= field;
    }
  });
  if (first && scroll) {
    (first as HTMLElement).scrollIntoView({ behavior: 'smooth', block: 'center' });
    const control = focusable(first);
    setTimeout(() => control?.focus({ preventScroll: true }), 300);
  }
  return count;
}

/** Hapus semua tanda merah (mis. saat formulir ditutup atau pindah langkah). */
export function clearRequired(root: HTMLElement | null | undefined): void {
  root?.querySelectorAll<HTMLElement>('.field-invalid').forEach((field) => mark(field, false));
}

function watch(root: HTMLElement): void {
  if (watched.has(root)) return;
  watched.add(root);
  const recheck = (event: Event) => {
    // Tunggu Angular memperbarui tampilan (mis. kartu file atau tag baru) sebelum diperiksa ulang.
    setTimeout(() => {
      const target = event.target as HTMLElement | null;
      const field = target?.closest<HTMLElement>('.field-invalid');
      if (field && !isEmpty(field)) mark(field, false);
      root.querySelectorAll<HTMLElement>('.field-invalid').forEach((f) => { if (!isEmpty(f)) mark(f, false); });
    }, 0);
  };
  root.addEventListener('input', recheck, true);
  root.addEventListener('change', recheck, true);
  root.addEventListener('click', recheck, true);
}

function labelText(field: HTMLElement): string {
  if (field.tagName === 'APP-DOC-FILE') return field.querySelector('.doc-file-label')?.textContent || '';
  const clone = field.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('input, select, textarea, small, .opt, ul, .tag-list, .inline-add, .doc-file-card, .doc-file-pick, .period-now, button')
    .forEach((el) => el.remove());
  // Hanya label milik kolom ini, bukan label kolom bersarang.
  clone.querySelectorAll('.field').forEach((el) => el.remove());
  return clone.textContent || '';
}

function isRequired(field: HTMLElement): boolean {
  if (field.hasAttribute('data-required')) return true;
  if (field.tagName !== 'APP-DOC-FILE' && field.querySelector(':scope > .req, :scope > span > .req')) return true;
  return /\*\s*$/.test(labelText(field).trim());
}

function isVisible(field: HTMLElement): boolean {
  return !!(field.offsetParent || field.getClientRects().length);
}

function isEmpty(field: HTMLElement): boolean {
  if (field.tagName === 'APP-DOC-FILE') return !!field.querySelector('.doc-file-pick');
  if (field.querySelector('.period-now')) return false;
  const tags = field.querySelector('app-tag-select');
  if (tags) return !tags.querySelector('.tag-list > *');
  const choice = field.querySelector('app-choice-field');
  if (choice) {
    const select = choice.querySelector('select');
    if (!select || select.disabled) return false;
    if (select.value === '__other') return !(choice.querySelector('input') as HTMLInputElement | null)?.value.trim();
    return !select.value;
  }
  const controls = Array.from(field.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input, select, textarea'))
    .filter((el) => !el.disabled && !(el instanceof HTMLInputElement && ['checkbox', 'radio', 'file', 'hidden', 'range'].includes(el.type)));
  if (!controls.length) return false;
  return controls.some((el) => {
    if (el instanceof HTMLSelectElement) return !el.value || /: null$|^null$/.test(el.value);
    return !el.value.trim();
  });
}

function focusable(field: HTMLElement): HTMLElement | null {
  return field.querySelector<HTMLElement>('input:not([type=hidden]):not([disabled]), select:not([disabled]), textarea:not([disabled])');
}

function mark(field: HTMLElement, invalid: boolean): void {
  field.classList.toggle('field-invalid', invalid);
  field.querySelectorAll(':scope input, :scope select, :scope textarea').forEach((el) => {
    if (invalid) el.setAttribute('aria-invalid', 'true'); else if (el.getAttribute('aria-invalid') === 'true') el.removeAttribute('aria-invalid');
  });
  let msg = field.querySelector<HTMLElement>(`:scope > .${MSG_CLASS}, :scope > .doc-file > .${MSG_CLASS}`);
  if (invalid && !msg) {
    msg = document.createElement('small');
    msg.className = `field-error ${MSG_CLASS}`;
    msg.setAttribute('role', 'alert');
    msg.textContent = translate('Wajib diisi');
    (field.tagName === 'APP-DOC-FILE' ? field.querySelector('.doc-file') || field : field).appendChild(msg);
  } else if (!invalid && msg) {
    msg.remove();
  }
}
