// A side panel that turns into a bottom sheet while `query` matches (phones and tablets).
// The panel keeps its place in the DOM, so the same links and filter serve both layouts.
const CLOSE_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>';

export function bottomSheet(panel: HTMLElement, query: string, title: string, openers: HTMLElement[]) {
  const mq = window.matchMedia(query);
  const scrim = document.createElement('div');
  scrim.className = 'sheet-scrim';
  (panel.closest('.cz') ?? document.body).append(scrim);

  const head = document.createElement('div');
  head.className = 'sheet-head';
  const label = document.createElement('span');
  label.textContent = title;
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'sheet-close';
  closeBtn.setAttribute('aria-label', `Close ${title.toLowerCase()}`);
  closeBtn.innerHTML = CLOSE_ICON;
  head.append(label, closeBtn);
  panel.prepend(head);

  let returnTo: HTMLElement | null = null;
  const isOpen = () => panel.classList.contains('open');
  const set = (on: boolean) => {
    if (on === isOpen()) return;
    panel.classList.toggle('open', on);
    scrim.classList.toggle('on', on);
    document.documentElement.classList.toggle('sheet-lock', on);
    openers.forEach((o) => o.setAttribute('aria-expanded', String(on)));
    if (on) closeBtn.focus();
    else returnTo?.focus();
  };
  const sync = () => {
    panel.classList.toggle('is-sheet', mq.matches);
    if (mq.matches) {
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-modal', 'true');
    } else {
      panel.removeAttribute('role');
      panel.removeAttribute('aria-modal');
      set(false);
    }
  };

  openers.forEach((o) => {
    o.setAttribute('aria-expanded', 'false');
    o.addEventListener('click', () => {
      returnTo = o;
      set(!isOpen());
    });
  });
  closeBtn.addEventListener('click', () => set(false));
  scrim.addEventListener('click', () => set(false));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen()) set(false); });
  mq.addEventListener('change', sync);
  sync();

  return {
    close: () => { returnTo = null; set(false); },
    get active() { return mq.matches; },
  };
}
