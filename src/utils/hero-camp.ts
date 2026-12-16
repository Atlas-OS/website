/** The SVG stays decorative; the button above the fire exposes its lit state. */
export function initCamp(signal: AbortSignal): void {
  for (const camp of document.querySelectorAll<HTMLElement>('[data-camp]')) {
    const toggle = camp.querySelector<HTMLButtonElement>('[data-camp-toggle]');
    if (!toggle) continue;
    const setLit = (lit: boolean) => {
      camp.toggleAttribute('data-camp-out', !lit);
      toggle.setAttribute('aria-pressed', String(lit));
    };
    setLit(true);
    toggle.hidden = false;
    toggle.addEventListener('click', () => setLit(camp.hasAttribute('data-camp-out')), { signal });
    signal.addEventListener(
      'abort',
      () => {
        toggle.hidden = true;
      },
      { once: true },
    );
  }
}
