/** Scroll halus ke elemen sehingga bagian atasnya tepat di bawah header yang menempel. */
export function scrollToSectionBelowHeader(id: string): void {
  const el = document.getElementById(id);
  if (!el) return;
  const header = document.querySelector('.site-header') as HTMLElement | null;
  const top = el.getBoundingClientRect().top + window.scrollY - (header?.offsetHeight ?? 0) - 16;
  window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
}
