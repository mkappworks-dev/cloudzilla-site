// Site-wide client behaviour: theme toggle, copy buttons, demo window, mobile menu.
// Every wiring guards on its DOM, so this loads safely on every page.
import { bottomSheet } from './sheet';

const THEME_KEY = 'cz-site-theme';

function wireTheme() {
  const root = document.documentElement;
  const buttons = document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]');
  const sync = () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    buttons.forEach((b) => b.setAttribute('aria-label', `Switch to ${next} theme`));
  };
  buttons.forEach((btn) =>
    btn.addEventListener('click', () => {
      root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(THEME_KEY, root.dataset.theme); } catch { /* storage blocked: theme lasts this page only */ }
      // Framed demo pages also hear the storage event; the message covers browsers that block storage.
      document.querySelectorAll('iframe').forEach((f) => f.contentWindow?.postMessage('cz-theme', location.origin));
      sync();
    }),
  );
  const follow = () => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch { /* storage blocked */ }
    if (saved === 'light' || saved === 'dark') { root.dataset.theme = saved; sync(); }
  };
  // The demo's own theme toggle writes the same key, from a frame, another tab, or before Back restores this page.
  addEventListener('storage', (e) => { if (e.key === THEME_KEY) follow(); });
  addEventListener('pageshow', (e) => { if (e.persisted) follow(); });
  sync();
}

function wireCopy() {
  document.querySelectorAll<HTMLElement>('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const label = btn.querySelector<HTMLElement>('[data-copy-label]');
      const original = btn.dataset.orig ?? label?.textContent ?? '';
      btn.dataset.orig = original;
      let ok = false;
      try {
        await navigator.clipboard.writeText(btn.dataset.copy ?? '');
        ok = true;
      } catch { /* clipboard denied or unavailable */ }
      btn.classList.toggle('copied', ok);
      if (label) label.textContent = ok ? 'Copied' : 'Copy failed';
      setTimeout(() => {
        btn.classList.remove('copied');
        if (label) label.textContent = original;
      }, 1600);
    });
  });
}

// Framed components report their height so each frame fits its content exactly.
function wireFrames() {
  window.addEventListener('message', (e) => {
    if (e.origin !== location.origin || !e.data?.czFrame) return;
    const frame = Array.from(document.querySelectorAll<HTMLIFrameElement>('.live iframe')).find((f) => f.contentWindow === e.source);
    if (frame) frame.style.height = `${e.data.h}px`;
  });
}

// Two stacked frames: the next page loads into the hidden one and is swapped in once it has loaded, so switching
// pages never shows the blank document an iframe paints between loads. Links inside the app go through the same swap.
function bufferedFrame(frame: HTMLIFrameElement, hooks: { ready?(f: HTMLIFrameElement): void; shown?(f: HTMLIFrameElement): void } = {}) {
  const twin = frame.cloneNode(false) as HTMLIFrameElement;
  ['id', 'src', 'data-db-frame'].forEach((a) => twin.removeAttribute(a));
  const parent = frame.parentElement;
  if (parent && getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
  twin.style.position = 'absolute';
  frame.after(twin);
  // The original frame stays in the flow and sizes the box; the twin is laid over it.
  const place = () => Object.assign(twin.style, { left: `${frame.offsetLeft}px`, top: `${frame.offsetTop}px`, width: `${frame.offsetWidth}px`, height: `${frame.offsetHeight}px` });
  new ResizeObserver(place).observe(frame);
  place();
  const setShown = (f: HTMLIFrameElement, on: boolean) => {
    f.style.visibility = on ? '' : 'hidden';
    if (on) { f.removeAttribute('aria-hidden'); f.removeAttribute('tabindex'); } else { f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1; }
  };
  setShown(twin, false);
  let shown = frame;
  let pending = 0;
  const load = (url: string) => new Promise<void>((resolve) => {
    const id = ++pending;
    const next = shown === frame ? twin : frame;
    next.addEventListener('load', () => {
      if (id !== pending) return resolve();
      hooks.ready?.(next);
      setShown(next, true);
      setShown(shown, false);
      shown = next;
      hooks.shown?.(next);
      resolve();
    }, { once: true });
    next.src = url;
  });
  const route = (f: HTMLIFrameElement) => f.addEventListener('load', () => {
    const doc = f.contentDocument;
    hooks.ready?.(f);
    doc?.addEventListener('click', (e) => {
      const a = (e.target as Element | null)?.closest?.('a');
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (a.target && a.target !== '_self') return;
      const url = new URL(a.getAttribute('href') ?? '', doc.baseURI);
      if (url.origin !== location.origin || !url.pathname.startsWith('/demo/app/') || (url.pathname === f.contentWindow?.location.pathname && url.hash)) return;
      e.preventDefault();
      void load(url.href);
    });
  });
  route(frame);
  route(twin);
  return { load, active: () => shown };
}

// The hero tour: a drawn pointer moves through the app the way a person would, pointing at something worth seeing on
// each page, then clicking the app's own link to the next one. It runs only while the window is on screen; the
// pause button (moving content past five seconds must be stoppable) hands the window back to the visitor.
// A page's acts, in order: point at something, press a control that stays on the page (a folder toggle), scroll
// slowly down to something, or open a link (the frame then loads `to`, which can carry a query).
type TourAct = { look: string } | { press: string } | { scroll: string } | { open: string; to: string };
interface TourStep { page: string; acts: TourAct[] }
// The demo has one file page (internal/router/router.go), so the file is reached the way that page is truthfully
// named: through the internal folder and the router folder in the side panel.
const TOUR: TourStep[] = [
  { page: 'home', acts: [{ open: 'a[href="repo.html"]', to: 'repo.html' }] },
  { page: 'repo', acts: [{ open: 'a[href="tree.html"]::internal', to: 'tree.html' }] },
  { page: 'tree', acts: [{ press: '[aria-controls="file-tree"][aria-expanded="false"]' }, { press: 'li[data-name="router"] [data-tree-toggle]' }, { open: 'li[data-name="router.go"] > a', to: 'blob.html' }] },
  { page: 'blob', acts: [{ look: '#blob-heading' }, { open: 'a[href="pulls.html"]', to: 'pulls.html' }] },
  { page: 'pulls', acts: [{ open: 'a[href="pr.html"]', to: 'pr.html' }] },
  { page: 'pr', acts: [{ look: '#pr-timeline > li' }, { scroll: 'text:All 6 required checks passed' }, { open: 'a[href="pr_files.html"]', to: 'pr_files.html' }] },
  { page: 'pr_files', acts: [{ look: 'text:internal/middleware/auth.go' }, { open: 'a[href="actions.html"]', to: 'actions.html' }] },
  { page: 'actions', acts: [{ open: 'a[href="actions_run.html?state=running"]', to: 'actions_run.html?state=running' }] },
  { page: 'actions_run', acts: [{ look: '#graph-heading' }, { open: 'a[href="repo_packages.html"]', to: 'repo_packages.html' }] },
  { page: 'repo_packages', acts: [{ open: 'a[href="package_detail.html?state=container"]', to: 'package_detail.html?state=container' }] },
  { page: 'package_detail', acts: [{ look: 'text:Tags' }, { open: 'a[href="home.html"]', to: 'home.html' }] },
];
function findIn(doc: Document, spec: string): HTMLElement | null {
  const visible = (el: Element | null): el is HTMLElement => !!el && el.getClientRects().length > 0 && el.getBoundingClientRect().width > 0;
  if (!spec.startsWith('text:')) {
    const [sel, text] = spec.split('::');
    return Array.from(doc.querySelectorAll<HTMLElement>(sel)).find((el) => visible(el) && (!text || el.textContent?.trim() === text)) ?? null;
  }
  const want = spec.slice(5);
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement;
    if (n.textContent?.includes(want) && visible(el)) return el.closest<HTMLElement>('a, button, li, tr') ?? el;
  }
  return null;
}
function wireDemoWindow() {
  const win = document.querySelector<HTMLElement>('[data-demo-window]');
  const frame = win?.querySelector('iframe');
  const pointer = win?.querySelector<HTMLElement>('.window-pointer');
  const toggle = win?.querySelector<HTMLButtonElement>('[data-tour-toggle]');
  if (!win || !frame || !pointer || !toggle) return;
  // Scrollbars are hidden in the toured window: the pointer scrolls it, so the bar is noise, and paused it still scrolls.
  const buffer = bufferedFrame(frame, { ready: (f) => {
    const d = f.contentDocument;
    if (!d || d.getElementById('cz-no-scrollbar')) return;
    const css = d.createElement('style');
    css.id = 'cz-no-scrollbar';
    css.textContent = 'html { scrollbar-width: none; } html::-webkit-scrollbar { display: none; }';
    d.head.append(css);
  } });
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  let paused = false;
  let onScreen = false;
  let run = 0;
  let step = 0;
  const live = (id: number) => id === run && !paused && onScreen;
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const goTo = (url: string) => Promise.race([buffer.load(`/demo/app/${url}`), sleep(5000)]);
  const doc = () => buffer.active().contentDocument;
  const pointAt = (el: HTMLElement) => {
    const w = win.getBoundingClientRect(), f = frame.getBoundingClientRect(), r = el.getBoundingClientRect();
    pointer.style.opacity = '1';
    pointer.style.transform = `translate(${f.left - w.left + r.left + Math.min(r.width / 2, 36)}px, ${f.top - w.top + r.top + r.height / 2 - 2}px)`;
  };
  const click = () => pointer.querySelector('svg')?.animate([{ transform: 'scale(1)' }, { transform: 'scale(.8)' }, { transform: 'scale(1)' }], { duration: 220 });
  // Scrolls the frame's own window (el.scrollIntoView would also scroll the page around the hero), eased by hand so a
  // long scroll reads as a person scrolling rather than a jump.
  const glide = (el: HTMLElement, ms: number) => new Promise<void>((resolve) => {
    const view = buffer.active().contentWindow;
    if (!view) return resolve();
    const from = view.scrollY;
    const to = Math.max(0, from + el.getBoundingClientRect().top - view.innerHeight / 2);
    const t0 = performance.now();
    const frame = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      const e = k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
      view.scrollTo(0, from + (to - from) * e);
      if (k < 1) requestAnimationFrame(frame); else resolve();
    };
    requestAnimationFrame(frame);
  });
  const inView = (el: HTMLElement) => {
    const r = el.getBoundingClientRect(), h = buffer.active().contentWindow?.innerHeight ?? 0;
    return r.top >= 50 && r.bottom <= h - 50;
  };

  const tour = async (id: number) => {
    await sleep(700);
    while (live(id)) {
      const s = TOUR[step];
      const d = doc();
      if (!d || !d.location.pathname.endsWith(`/${s.page}.html`)) {
        await goTo(`${s.page}.html`);
        await sleep(250);
        continue;
      }
      let to: string | null = null;
      for (const act of s.acts) {
        const spec = 'look' in act ? act.look : 'press' in act ? act.press : 'scroll' in act ? act.scroll : act.open;
        const el = findIn(d, spec);
        if (!el) continue;
        if (!inView(el)) { await glide(el, 'scroll' in act ? 1500 : 500); if (!live(id)) return; }
        pointAt(el);
        await sleep('open' in act || 'press' in act ? 520 : 750); if (!live(id)) return;
        if ('press' in act) { click(); el.click(); await sleep(450); }
        if ('open' in act) { click(); await sleep(140); to = act.to; break; }
        if (!live(id)) return;
      }
      step = (step + 1) % TOUR.length;
      await goTo(to ?? `${TOUR[step].page}.html`); if (!live(id)) return;
      await sleep(300);
    }
  };
  const start = () => { if (paused || !onScreen) return; run += 1; win.classList.add('is-touring'); void tour(run); };
  const stop = () => { run += 1; pointer.style.opacity = '0'; };

  toggle.hidden = false;
  toggle.addEventListener('click', () => {
    paused = !paused;
    toggle.setAttribute('aria-pressed', String(paused));
    const label = toggle.querySelector('[data-tour-label]');
    if (label) label.textContent = paused ? 'Resume tour' : 'Pause tour';
    win.classList.toggle('is-touring', !paused);
    if (paused) stop(); else start();
  });
  new IntersectionObserver((entries) => {
    onScreen = entries[entries.length - 1].isIntersecting;
    if (onScreen) start(); else stop();
  }, { threshold: 0.3 }).observe(win);
}

// /demo: the index loads screens into the live window, follows navigation inside it, and filters.
function wireDemoBrowser() {
  const root = document.querySelector<HTMLElement>('[data-demo-browser]');
  if (!root) return;
  const frame = root.querySelector<HTMLIFrameElement>('[data-db-frame]');
  const open = root.querySelector<HTMLAnchorElement>('[data-window-open]');
  const nowTitle = root.querySelector<HTMLElement>('[data-db-now-title]');
  const nowRoute = root.querySelector<HTMLElement>('[data-db-now-route]');
  const links = Array.from(root.querySelectorAll<HTMLAnchorElement>('[data-db-screen]'));
  const wide = window.matchMedia('(min-width: 901px)');
  const indexPanel = root.querySelector<HTMLElement>('#db-index');
  const sheetOpeners = Array.from(root.querySelectorAll<HTMLElement>('[data-db-sheet]'));
  const sheet = indexPanel ? bottomSheet(indexPanel, '(max-width: 900px)', 'Screens', sheetOpeners) : null;
  // Wherever the frame lands, including links inside the mocks, the index follows.
  const buffer = frame ? bufferedFrame(frame, { shown: (f) => {
    const file = f.contentWindow?.location.pathname.split('/').pop() ?? '';
    mark(file.endsWith('.html') ? file : `${file}.html`);
  } }) : null;
  const mark = (file: string) => {
    const hit = links.find((a) => a.dataset.dbScreen === file);
    if (!hit) return;
    links.forEach((a) => (a === hit ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    if (nowTitle) nowTitle.textContent = hit.dataset.dbTitle ?? '';
    if (nowRoute) nowRoute.textContent = hit.dataset.dbRoute ?? '';
    if (open) open.href = `/demo/app/${file}`;
    // replaceState, not pushState: the frame's own navigations already give Back/Forward their steps.
    const url = new URL(location.href);
    url.searchParams.set('screen', file.replace(/\.html$/, ''));
    history.replaceState(null, '', url);
    // Scroll only the index; scrollIntoView would also scroll the page to it.
    const index = root.querySelector<HTMLElement>('.db-index');
    if (index && wide.matches) {
      const y = hit.offsetTop;
      if (y < index.scrollTop + 60 || y > index.scrollTop + index.clientHeight - 60) index.scrollTop = y - index.clientHeight / 3;
    }
  };
  links.forEach((a) =>
    a.addEventListener('click', (e) => {
      if (!frame || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      void buffer?.load(a.getAttribute('href') ?? '');
      mark(a.dataset.dbScreen ?? '');
      // Below 900px the list is a bottom sheet: close it and bring the window into view (61px clears the site nav).
      if (!wide.matches) {
        sheet?.close();
        window.scrollTo({ top: root.getBoundingClientRect().top + window.scrollY - 61 });
      }
    }),
  );
  // A shared /demo?screen=… link opens on that screen.
  const wanted = new URLSearchParams(location.search).get('screen');
  if (wanted && frame && links.some((a) => a.dataset.dbScreen === `${wanted}.html`)) {
    void buffer?.load(`/demo/app/${wanted}.html`);
    mark(`${wanted}.html`);
  }
  const collapse = root.querySelector<HTMLButtonElement>('[data-db-collapse]');
  collapse?.addEventListener('click', () => {
    const hide = root.classList.toggle('is-collapsed');
    collapse.setAttribute('aria-expanded', String(!hide));
    collapse.setAttribute('aria-label', hide ? 'Show the screen list' : 'Hide the screen list');
  });
  const filter = root.querySelector<HTMLInputElement>('[data-db-filter]');
  const empty = root.querySelector<HTMLElement>('[data-db-empty]');
  filter?.addEventListener('input', () => {
    const q = filter.value.trim().toLowerCase();
    let shown = 0;
    root.querySelectorAll<HTMLElement>('[data-db-group]').forEach((g) => {
      let any = false;
      g.querySelectorAll<HTMLAnchorElement>('[data-db-screen]').forEach((a) => {
        const hit = !q || `${a.dataset.dbTitle} ${a.dataset.dbRoute}`.toLowerCase().includes(q);
        (a.parentElement as HTMLElement).hidden = !hit;
        if (hit) { any = true; shown++; }
      });
      g.hidden = !any;
    });
    if (empty) empty.hidden = shown > 0;
  });
}

function wireMenu() {
  document.querySelectorAll<HTMLDetailsElement>('.nav-menu').forEach((menu) => {
    menu.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => { menu.open = false; }));
    document.addEventListener('click', (e) => { if (!menu.contains(e.target as Node)) menu.open = false; });
    menu.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary')?.focus(); }
    });
  });
}

// The closing diagram plays each time it comes into view, and resets only once fully off screen
// so it never jumps back while partly visible.
// There is one diagram per layout; the hidden one never intersects, so it waits in its start state until shown.
function wireCtaDiagram() {
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelectorAll<SVGElement>('.cta-net').forEach((diagram) => {
    diagram.dataset.anim = 'ready';
    new IntersectionObserver((entries) => {
      const ratio = entries[entries.length - 1].intersectionRatio;
      if (ratio >= 0.6 && diagram.dataset.anim !== 'play') diagram.dataset.anim = 'play';
      else if (ratio === 0) diagram.dataset.anim = 'ready';
    }, { threshold: [0, 0.6] }).observe(diagram);
  });
}

type Step = readonly [el: HTMLElement, at: number];
interface Story { prepare?(doc: Document): Promise<void>; reset(doc: Document): void; play(doc: Document): void }
const shown = (el: Element | null | undefined): el is HTMLElement => !!el && el.getBoundingClientRect().height > 0;
const seq = (els: Element[], start: number, gap: number): Step[] => els.filter(shown).map((el, i) => [el, start + i * gap] as const);
const endOf = (steps: Step[], fallback: number) => (steps.length ? steps[steps.length - 1][1] : fallback);
const ease = 'cubic-bezier(.16, 1, .3, 1)';

// A story that fades and lifts the given elements in, in order.
const reveal = (steps: (doc: Document) => Step[]): Story => ({
  reset: (doc) => steps(doc).forEach(([el]) => { el.style.transition = 'none'; el.style.opacity = '0'; el.style.transform = 'translateY(10px)'; }),
  play: (doc) => {
    const at = steps(doc);
    requestAnimationFrame(() => at.forEach(([el, delay]) => {
      el.style.transition = `opacity .5s ease ${delay}ms, transform .5s ${ease} ${delay}ms`;
      el.style.opacity = '1';
      el.style.transform = 'none';
    }));
  },
});

// The pull request's merge box steps through the states a real review passes through, rewritten in place so the
// frame's trimmed height never changes: changes requested, then waiting on the re-review, then ready to merge.
type Merge = 'changes' | 'pending' | 'ready';
const TONES = {
  changes: ['bg-destructive/10', 'bg-destructive-fill text-destructive-fill-foreground', 'text-destructive'],
  pending: ['bg-warning/10', 'bg-warning text-warning-foreground', 'text-warning'],
  ready: ['bg-success/10', 'bg-success-fill text-success-fill-foreground', 'text-success'],
} as const;
const TONE_CLASSES = Object.values(TONES).flatMap((t) => t.join(' ').split(' '));
const ALERT_ICON = '<circle cx="12" cy="12" r="9"></circle><path d="M12 8v4M12 16h.01"></path>';
const waitRow = (text: string) => `<svg class="text-warning shrink-0" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">${ALERT_ICON}</svg><span class="flex-1">${text}</span>`;
const mergeBox = (doc: Document) => Array.from(doc.querySelectorAll<HTMLElement>('section')).find((sec) => {
  const h3 = sec.querySelector('h3');
  return shown(sec) && !!h3 && (h3.dataset.czTitle !== undefined || /Ready to merge/.test(h3.textContent ?? ''));
});

function setMerge(box: HTMLElement, state: Merge, checksDone: boolean) {
  const header = box.querySelector('header');
  const icon = header?.querySelector<HTMLElement>('span');
  const h3 = header?.querySelector('h3');
  const note = header?.querySelector('p');
  if (!header || !icon || !h3 || !note) return;
  if (h3.dataset.czTitle === undefined) {
    h3.dataset.czTitle = h3.textContent ?? '';
    note.dataset.czNote = note.textContent ?? '';
    icon.dataset.czIcon = icon.querySelector('svg')?.innerHTML ?? '';
    box.querySelectorAll<HTMLElement>('ul > li').forEach((li) => { li.dataset.czRow = li.innerHTML; });
  }
  const [bg, fill, text] = TONES[state];
  [header, icon, h3].forEach((el) => { el.classList.remove(...TONE_CLASSES); el.style.transition = 'background-color .4s, color .4s'; });
  header.classList.add(bg);
  icon.classList.add(...fill.split(' '));
  h3.classList.add(text);
  const title = h3.dataset.czTitle ?? '';
  if (state === 'ready') h3.textContent = title;
  else h3.textContent = state === 'changes' ? 'Changes requested' : 'Review required';
  note.textContent = state === 'changes' ? 'review-bot asked for changes, so merging is blocked.'
    : state === 'pending' ? 'The fix is pushed. Waiting for review-bot to look again.' : note.dataset.czNote ?? '';
  const svg = icon.querySelector('svg');
  if (svg) svg.innerHTML = state === 'ready' ? icon.dataset.czIcon ?? '' : ALERT_ICON;
  box.querySelectorAll<HTMLElement>('ul > li').forEach((li) => {
    const row = li.dataset.czRow ?? '';
    if (/review/i.test(row)) {
      li.innerHTML = state === 'ready' ? row : waitRow(state === 'changes' ? 'Changes requested by review-bot' : 'Waiting for review-bot to re-review');
    } else if (/required checks/i.test(row)) {
      li.innerHTML = state === 'pending' && !checksDone ? waitRow('Checks running on the fix') : row;
    }
  });
  const footer = box.querySelector<HTMLElement>('footer');
  if (footer) { footer.style.transition = 'opacity .4s'; footer.style.opacity = state === 'ready' ? '' : '.4'; }
}

// Timed steps for a state-based story; cancelled on reset so a story left mid-way never lands late.
function timeline() {
  let ids: number[] = [];
  return {
    clear: () => { ids.forEach(clearTimeout); ids = []; },
    at: (ms: number, fn: () => void) => { ids.push(window.setTimeout(fn, ms)); },
  };
}

const reviewTimes = timeline();
const reviewStory: Story = {
  reset: (doc) => {
    reviewTimes.clear();
    const talk = Array.from(doc.querySelectorAll<HTMLElement>('#pr-timeline > li')).filter(shown);
    talk.forEach((li, i) => { li.style.transition = 'none'; li.style.opacity = i === 0 ? '' : '.25'; });
    const box = mergeBox(doc);
    if (box) setMerge(box, 'changes', false);
  },
  play: (doc) => {
    const talk = Array.from(doc.querySelectorAll<HTMLElement>('#pr-timeline > li')).filter(shown);
    const box = mergeBox(doc);
    const arrive = (li: HTMLElement | undefined) => { if (li) { li.style.transition = 'opacity .25s ease'; li.style.opacity = ''; } };
    const after = reviewTimes.at;
    after(400, () => { arrive(talk[1]); if (box) setMerge(box, 'pending', false); });
    after(850, () => { if (box) setMerge(box, 'pending', true); });
    after(1300, () => { talk.slice(2).forEach(arrive); if (box) setMerge(box, 'ready', true); });
  },
};

// A new image version is pushed: the tags stop at v0.4.0, a v0.4.1 row arrives publishing, then becomes the latest
// tag and the pull command follows it. The tags card keeps its full height so the frame never changes size.
const PUBLISHING = '<span class="inline-flex items-center gap-1.5 text-[12px] text-muted-foreground"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M21 12a9 9 0 1 1-6.2-8.6"><animateTransform attributeName="transform" type="rotate" from="0 12 12" to="360 12 12" dur=".9s" repeatCount="indefinite"/></path></svg>Publishing</span>';
const packageTimes = timeline();
function packageParts(doc: Document) {
  const tags = doc.querySelector<HTMLElement>('section:has(#tags-heading)');
  const rows = tags ? Array.from(tags.querySelectorAll<HTMLElement>('tbody tr')) : [];
  const badges = (row?: HTMLElement) => row?.querySelector<HTMLElement>('th div') ?? row?.querySelector<HTMLElement>('th');
  const header = doc.querySelector<HTMLElement>('[data-cz-version]') ?? Array.from(doc.querySelectorAll<HTMLElement>('span.font-mono')).find((el) => el.textContent === 'v0.4.1' && el.parentElement?.textContent?.includes('latest'));
  const pin = Array.from(doc.querySelectorAll<HTMLElement>('p span.font-mono')).find((el) => el.dataset.czPin !== undefined || el.textContent?.startsWith('cloudzilla-server@'));
  const pullsHead = Array.from(doc.querySelectorAll<HTMLElement>('span')).find((el) => /^[\d,]+ pulls$/.test(el.textContent?.trim() ?? ''));
  const pullsCell = rows[0]?.querySelectorAll<HTMLElement>('td')[2];
  return { tags, rows, newest: rows[0], prev: rows[1], badges, count: tags?.querySelector<HTMLElement>('header span'), cmd: doc.querySelector<HTMLInputElement>('#pull-cmd'), header, pin, pullsHead, pullsCell };
}
// After the release lands, the new tag's pull count and the package total tick up to their real values.
const PULLS_BEHIND = 3;
function setPulls(doc: Document, behind: number, flash = false) {
  const { pullsHead, pullsCell } = packageParts(doc);
  const show = (el: HTMLElement | undefined, suffix: string) => {
    if (!el) return;
    if (el.dataset.czPulls === undefined) el.dataset.czPulls = (el.textContent ?? '').replace(/[^\d]/g, '');
    el.textContent = `${(Number(el.dataset.czPulls) - behind).toLocaleString('en-US')}${suffix}`;
    if (flash) {
      el.style.transition = 'none';
      el.style.color = 'hsl(150 58% 42%)';
      requestAnimationFrame(() => { el.style.transition = 'color .6s ease'; el.style.color = ''; });
    }
  };
  show(pullsHead, ' pulls');
  show(pullsCell, '');
}
function setPackage(doc: Document, state: 'before' | 'publishing' | 'after') {
  const { tags, newest, prev, badges, count, cmd, header, pin } = packageParts(doc);
  if (!tags || !newest) return;
  const tag = badges(newest);
  if (tag && tag.dataset.czBadges === undefined) {
    tag.dataset.czBadges = tag.innerHTML;
    if (cmd) cmd.dataset.czCmd = cmd.value;
    if (header) header.dataset.czVersion = header.textContent ?? '';
    if (pin) pin.dataset.czPin = pin.textContent ?? '';
  }
  newest.style.display = state === 'before' ? 'none' : '';
  newest.style.transition = 'opacity .5s ease';
  newest.style.opacity = state === 'before' ? '0' : '1';
  // The spinner sits in the digest cell, which is wider than it, so no column changes width mid-story.
  const digest = newest.querySelector<HTMLElement>('td');
  if (digest && digest.dataset.czDigest === undefined) digest.dataset.czDigest = digest.innerHTML;
  if (digest) digest.innerHTML = state === 'publishing' ? PUBLISHING : digest.dataset.czDigest ?? '';
  newest.querySelectorAll<HTMLElement>('td').forEach((td) => { td.style.transition = 'opacity .5s ease'; td.style.opacity = state === 'after' || (state === 'publishing' && td === digest) ? '' : '0'; });
  if (tag) tag.innerHTML = state === 'after' ? tag.dataset.czBadges ?? '' : tag.querySelector('code')?.outerHTML ?? '';
  // v0.4.0 wears the 'latest' badge until v0.4.1 lands, in the same wrapping row the real badges use.
  const prevCell = prev?.querySelector<HTMLElement>('th');
  if (prevCell) {
    if (prevCell.dataset.czCell === undefined) prevCell.dataset.czCell = prevCell.innerHTML;
    const code = prevCell.querySelector('code')?.outerHTML ?? '';
    prevCell.innerHTML = state === 'after' ? prevCell.dataset.czCell
      : `<div class="flex flex-wrap items-center gap-1.5">${code}${code.replace(/>[^<]*<\/code>$/, '>latest</code>')}</div>`;
  }
  if (count) count.textContent = state === 'after' ? '4' : '3';
  setPulls(doc, state === 'after' ? 0 : PULLS_BEHIND);
  if (header) { header.style.transition = 'color .4s'; header.textContent = state === 'after' ? header.dataset.czVersion ?? '' : 'v0.4.0'; }
  const prevDigest = prev?.querySelector('td span.font-mono')?.textContent?.trim();
  if (pin && prevDigest) pin.textContent = state === 'after' ? pin.dataset.czPin ?? '' : `cloudzilla-server@${prevDigest}`;
  if (cmd?.dataset.czCmd) {
    cmd.value = state === 'after' ? cmd.dataset.czCmd : cmd.dataset.czCmd.replace(/:v0\.4\.1$/, ':v0.4.0');
    cmd.style.transition = 'box-shadow .4s ease';
    cmd.style.boxShadow = '';
  }
}
const packagesStory: Story = {
  reset: (doc) => {
    packageTimes.clear();
    const { tags } = packageParts(doc);
    if (!tags) return;
    // Measured in the finished state on every reset, since fonts and frame width can settle after the first one.
    tags.style.height = '';
    setPackage(doc, 'after');
    tags.style.height = `${tags.offsetHeight}px`;
    setPackage(doc, 'before');
  },
  play: (doc) => {
    packageTimes.at(500, () => setPackage(doc, 'publishing'));
    packageTimes.at(1400, () => {
      setPackage(doc, 'after');
      const cmd = doc.querySelector<HTMLInputElement>('#pull-cmd');
      if (cmd) { cmd.style.boxShadow = '0 0 0 3px hsl(150 58% 45% / .35)'; packageTimes.at(1000, () => { cmd.style.boxShadow = ''; }); }
      setPulls(doc, PULLS_BEHIND);
    });
    for (let i = PULLS_BEHIND - 1; i >= 0; i--) packageTimes.at(1900 + (PULLS_BEHIND - 1 - i) * 300, () => setPulls(doc, i, true));
  },
};

// An admin sets up SAML: the identity provider details are typed in (the page's own hint follows each keystroke),
// the settings are saved, and the switch turns on with the metadata link. The header keeps its first height, since
// the hint gets shorter as fields fill in.
const SAML_VALUES: [string, string][] = [
  ['saml_entity_id', 'https://git.example.com/auth/saml/metadata'],
  ['saml_sso_url', 'https://idp.example.com/sso/saml'],
  ['saml_acs_url', 'https://git.example.com/auth/saml/callback'],
  ['saml_idp_cert', 'MIIDdzCCAl+gAwIBAgIEb2QwDQYJKoZIhvcNAQELBQAwbDEQMA4GA1UEBhMHVW5rbm93bjEQMA4GA1UE'],
];
const ssoTimes = timeline();
function samlParts(doc: Document) {
  const field = (id: string) => doc.getElementById(id) as HTMLInputElement | HTMLTextAreaElement | null;
  const head = doc.getElementById('saml-switch')?.closest<HTMLElement>('.border-b');
  return { field, head, switchBox: doc.getElementById('saml-switch'), toggle: doc.getElementById('saml_enabled') as HTMLInputElement | null, hint: doc.getElementById('saml-switch-needs'), metadata: doc.getElementById('saml-metadata'), save: doc.querySelector<HTMLElement>('[data-sso-save][form="sso-saml-form"]') };
}
// A pointer drawn inside the frame, so the admin's clicks read like a screen recording of the real page.
const POINTER = '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 2l13 7.2-5.6 1.4-2.7 5.2z" fill="#111" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>';
function pointer(doc: Document) {
  let el = doc.getElementById('cz-pointer');
  if (!el) {
    el = doc.createElement('div');
    el.id = 'cz-pointer';
    el.innerHTML = POINTER;
    el.style.cssText = 'position:absolute;left:0;top:0;z-index:50;pointer-events:none;opacity:0;transition:transform .32s cubic-bezier(.4,0,.2,1),opacity .2s ease';
    doc.body.append(el);
  }
  const zoom = parseFloat(doc.body.style.zoom) || 1;
  const moveTo = (target: Element | null | undefined, dx = 0.5) => {
    if (!target || !el) return;
    const r = target.getBoundingClientRect();
    el.style.opacity = '1';
    el.style.transform = `translate(${(r.left + Math.min(r.width * dx, 28)) / zoom}px, ${(r.top + r.height / 2 - 2) / zoom}px)`;
  };
  const click = () => {
    const svg = el?.querySelector('svg');
    if (!svg) return;
    svg.animate([{ transform: 'scale(1)' }, { transform: 'scale(.8)' }, { transform: 'scale(1)' }], { duration: 220 });
  };
  const park = () => { if (el) { el.style.transition = 'none'; el.style.opacity = '0'; el.style.transform = `translate(${doc.body.clientWidth * 0.7}px, ${doc.body.clientHeight * 0.85}px)`; requestAnimationFrame(() => { if (el) el.style.transition = 'transform .32s cubic-bezier(.4,0,.2,1),opacity .2s ease'; }); } };
  return { moveTo, click, park };
}

// The admin tab bar switches between Users, Audit log and Single sign-on. The other two pages' content is fetched once
// and mounted beside the SSO content; the frame is held at the SSO height, so taller pages are cut off like a viewport.
type AdminTab = 'users' | 'audit' | 'sso';
const ADMIN_PAGES: Record<Exclude<AdminTab, 'sso'>, string> = { users: 'admin_users.html', audit: 'audit_log.html' };
// Columns each tab keeps, so its table fits the frame instead of being sliced at the right edge. The tabs are only
// glimpsed, so they need to scan, not be complete; the demo pages themselves keep every column.
const ADMIN_COLUMNS: Record<Exclude<AdminTab, 'sso'>, { wide: string[]; narrow: string[] }> = {
  users: { wide: ['User', 'Email', 'Role', 'Status'], narrow: ['User', 'Role', 'Status'] },
  audit: { wide: ['Time', 'Actor', 'Action'], narrow: ['Actor', 'Action'] },
};
function keepColumns(panel: HTMLElement, keep: string[]) {
  panel.querySelectorAll('table').forEach((table) => {
    const heads = Array.from(table.querySelectorAll('thead th'));
    const drop = heads.map((th, i) => (keep.includes((th.textContent ?? '').replace(/[^A-Za-z0-9 -]/g, '').trim()) ? -1 : i)).filter((i) => i >= 0);
    table.querySelectorAll('tr').forEach((tr) => drop.forEach((i) => { const cell = tr.children[i] as HTMLElement | undefined; if (cell) cell.style.display = 'none'; }));
  });
}
const ADMIN_HREF: Record<AdminTab, string> = { users: 'admin_users.html', audit: 'audit_log.html', sso: 'sso_settings.html' };
async function mountAdminTabs(doc: Document) {
  const root = doc.querySelector<HTMLElement>('nav[aria-label="Admin sections"]')?.parentElement;
  if (!root || root.dataset.czTabs) return;
  root.dataset.czTabs = 'loading';
  Array.from(root.children).forEach((el) => { if (el.tagName !== 'NAV') (el as HTMLElement).dataset.czPanel = 'sso'; });
  for (const [tab, page] of Object.entries(ADMIN_PAGES)) {
    try {
      const html = await (await fetch(`/demo/app/${page}`)).text();
      const src = new DOMParser().parseFromString(html, 'text/html').querySelector('nav[aria-label="Admin sections"]')?.parentElement;
      Array.from(src?.children ?? []).filter((el) => el.tagName !== 'NAV' && el.tagName !== 'SCRIPT' && el.tagName !== 'DIALOG').forEach((el) => {
        const node = doc.importNode(el, true) as HTMLElement;
        node.dataset.czPanel = tab;
        node.style.display = 'none';
        // Without its scroller, a wide table is clipped like the rest of the page instead of shrinking the frame.
        [node, ...Array.from(node.querySelectorAll<HTMLElement>('*'))].forEach((n) => {
          const scrollers = Array.from(n.classList).filter((c) => /(^|:)overflow(-[xy])?-(auto|scroll)$/.test(c));
          if (scrollers.length) { n.classList.remove(...scrollers); n.style.overflow = 'hidden'; }
        });
        const cols = ADMIN_COLUMNS[tab as Exclude<AdminTab, 'sso'>];
        keepColumns(node, doc.documentElement.clientWidth < 480 ? cols.narrow : cols.wide);
        root.append(node);
      });
    } catch { /* the walkthrough falls back to the SSO page alone */ }
  }
  root.dataset.czTabs = 'ready';
}
function setAdminTab(doc: Document, tab: AdminTab) {
  const nav = doc.querySelector('nav[aria-label="Admin sections"]');
  nav?.querySelectorAll<HTMLAnchorElement>('a').forEach((a) => {
    const on = a.getAttribute('href') === ADMIN_HREF[tab];
    a.classList.toggle('border-foreground', on); a.classList.toggle('text-foreground', on); a.classList.toggle('font-medium', on);
    a.classList.toggle('border-transparent', !on); a.classList.toggle('text-muted-foreground', !on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  doc.querySelectorAll<HTMLElement>('[data-cz-panel]').forEach((el) => { el.style.display = el.dataset.czPanel === tab ? '' : 'none'; });
}
const adminTabLink = (doc: Document, tab: AdminTab) => doc.querySelector(`nav[aria-label="Admin sections"] a[href="${ADMIN_HREF[tab]}"]`);

const ssoStory: Story = {
  prepare: mountAdminTabs,
  reset: (doc) => {
    ssoTimes.clear();
    const { field, head, toggle, hint, metadata, save } = samlParts(doc);
    SAML_VALUES.forEach(([id]) => { const f = field(id); if (f) { f.value = ''; f.dispatchEvent(new Event('input', { bubbles: true })); } });
    if (toggle) { toggle.checked = false; toggle.disabled = true; }
    if (hint) hint.style.display = '';
    if (head) { head.style.minHeight = ''; head.style.minHeight = `${head.offsetHeight}px`; }
    const root = doc.querySelector<HTMLElement>('nav[aria-label="Admin sections"]')?.parentElement;
    if (root) {
      setAdminTab(doc, 'sso');
      root.style.height = '';
      root.style.height = `${root.offsetHeight}px`;
      root.style.overflow = 'hidden';
      if (root.dataset.czTabs === 'ready') setAdminTab(doc, 'users');
    }
    metadata?.classList.add('hidden');
    metadata?.classList.remove('inline-flex');
    if (save) { save.style.transition = 'transform .15s ease'; save.style.transform = ''; }
    pointer(doc).park();
  },
  play: (doc) => {
    const { field, toggle, hint, metadata, save } = samlParts(doc);
    const cursor = pointer(doc);
    let t = 200;
    if (doc.querySelector('[data-cz-tabs="ready"]')) {
      t += 300;
      ssoTimes.at(t, () => cursor.moveTo(adminTabLink(doc, 'audit')));
      t += 350;
      ssoTimes.at(t, () => { cursor.click(); setAdminTab(doc, 'audit'); });
      t += 500;
      ssoTimes.at(t, () => cursor.moveTo(adminTabLink(doc, 'sso')));
      t += 350;
      ssoTimes.at(t, () => { cursor.click(); setAdminTab(doc, 'sso'); });
      t += 250;
    }
    SAML_VALUES.forEach(([id, value]) => {
      const f = field(id);
      if (!f) return;
      ssoTimes.at(t, () => cursor.moveTo(f, 0));
      t += 350;
      ssoTimes.at(t, () => cursor.click());
      t += 80;
      // Long values type their first stretch, then complete, so the certificate doesn't take the whole story.
      const typed = Math.min(value.length, 32);
      for (let i = 1; i <= typed; i++) {
        ssoTimes.at(t, () => { f.value = value.slice(0, i === typed ? value.length : i); f.dispatchEvent(new Event('input', { bubbles: true })); });
        t += 8;
      }
      t += 60;
    });
    ssoTimes.at(t, () => cursor.moveTo(save));
    t += 350;
    ssoTimes.at(t, () => { cursor.click(); if (save) save.style.transform = 'scale(.96)'; });
    t += 150;
    ssoTimes.at(t, () => {
      // Saved: the page's 'ready to save' ring comes off and the switch can be turned on.
      if (save) { save.style.transform = ''; save.classList.remove('ring-2', 'ring-switch', 'ring-offset-2', 'ring-offset-card'); }
      if (hint) hint.style.display = 'none';
      if (toggle) toggle.disabled = false;
    });
    t += 200;
    ssoTimes.at(t, () => cursor.moveTo(toggle?.nextElementSibling));
    t += 350;
    ssoTimes.at(t, () => {
      cursor.click();
      if (toggle) toggle.checked = true;
      metadata?.classList.remove('hidden');
      metadata?.classList.add('inline-flex');
    });
  },
};

// Each feature row's live frame replays a short story when scrolled to.
const STORIES: Record<string, Story> = {
  review: reviewStory,
  // The job graph fills column by column, then the run is marked as succeeded.
  ci: reveal((doc) => {
    const cols = Array.from(doc.querySelectorAll('section:has(#graph-heading) ol > li'));
    const jobs = cols.flatMap((li, i) => (li.querySelector('a') ? Array.from(li.querySelectorAll('a')) : [li]).filter(shown).map((el) => [el, 200 + i * 300] as Step));
    const status = doc.querySelector<HTMLElement>('#run-title + span');
    return [...jobs, ...seq(status ? [status] : [], endOf(jobs, 0) + 350, 0)];
  }),
  packages: packagesStory,
  sso: ssoStory,
};

// A frame is reset only after it has loaded off screen, so one already in view never blinks out.
function wireStories() {
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelectorAll<HTMLElement>('.live[data-play]').forEach((link) => {
    const story = STORIES[link.dataset.play ?? ''];
    if (!story) return;
    const frames = Array.from(link.querySelectorAll('iframe'));
    const doc = () => frames.find((f) => f.offsetParent)?.contentDocument;
    let visible = false;
    frames.forEach((f) => f.addEventListener('load', async () => {
      const d = doc();
      if (!d) return;
      await story.prepare?.(d);
      if (!visible) story.reset(d);
    }));
    new IntersectionObserver((entries) => {
      const ratio = entries[entries.length - 1].intersectionRatio;
      const d = doc();
      if (!d) return;
      if (ratio >= 0.5 && !visible) { visible = true; story.play(d); }
      else if (ratio === 0 && visible) { visible = false; story.reset(d); }
    }, { threshold: [0, 0.5] }).observe(link);
  });
}

function init() {
  wireTheme();
  wireCopy();
  wireMenu();
  wireFrames();
  wireDemoWindow();
  wireDemoBrowser();
  wireCtaDiagram();
  wireStories();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
