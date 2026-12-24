// Scroll-spy de la ficha: resalta la entrada activa del índice ("En esta ficha")
// y muestra la sección actual como último tramo del breadcrumb.
// El índice y los enlaces funcionan sin este script; esto solo es mejora progresiva.

const FLASH_CLASS = 'is-target-flash';
const FLASH_MS = 1400;

const flash = (target: HTMLElement | null) => {
  if (!target) return;
  target.classList.remove(FLASH_CLASS);
  void target.offsetWidth; // reinicia la animación si se repite el salto
  target.classList.add(FLASH_CLASS);
  window.setTimeout(() => target.classList.remove(FLASH_CLASS), FLASH_MS);
};

export function initNotebookOutline() {
  const w = window as Window & { __xtOutlineBound?: boolean };
  if (w.__xtOutlineBound) return;
  w.__xtOutlineBound = true;

  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-toc-link]'));
  if (links.length === 0) return;

  const meta = new Map<string, { kind: string; crumb: string }>();
  links.forEach((link) => {
    const id = decodeURIComponent(link.hash.slice(1));
    if (!meta.has(id)) {
      meta.set(id, { kind: link.dataset.kind ?? 'section', crumb: link.dataset.crumb ?? '' });
    }
  });

  const targets = Array.from(meta.keys())
    .map((id) => document.getElementById(id))
    .filter((el): el is HTMLElement => el !== null)
    .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));

  const header = document.querySelector<HTMLElement>('.site-header');
  const crumbs = document.querySelector<HTMLElement>('[data-crumbs]');
  const crumbSection = document.querySelector<HTMLElement>('[data-crumb-section]');
  const crumbLabel = crumbSection?.querySelector<HTMLElement>('[data-crumb-label]') ?? null;
  const title = document.querySelector<HTMLElement>('.notebook-header h1');
  const rail = document.querySelector<HTMLElement>('.nb-toc--rail');

  let current: string | null = null;
  let ticking = false;

  const topOffset = () =>
    (header?.getBoundingClientRect().height ?? 0) + (crumbs?.getBoundingClientRect().height ?? 0) + 24;

  const keepRailLinkVisible = (link: HTMLElement | undefined) => {
    if (!rail || !link || rail.scrollHeight <= rail.clientHeight) return;
    const railBox = rail.getBoundingClientRect();
    const linkBox = link.getBoundingClientRect();
    if (linkBox.top < railBox.top || linkBox.bottom > railBox.bottom) {
      rail.scrollTop += linkBox.top - railBox.top - railBox.height / 2 + linkBox.height / 2;
    }
  };

  const update = () => {
    ticking = false;
    const offset = topOffset();
    let active = '';

    for (const target of targets) {
      if (target.getBoundingClientRect().top - offset <= 0) active = target.id;
      else break;
    }

    const atBottom =
      window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
    if (atBottom && targets.length > 0) active = targets[targets.length - 1].id;

    if (active !== current) {
      current = active;
      links.forEach((link) => {
        if (active && decodeURIComponent(link.hash.slice(1)) === active) {
          link.setAttribute('aria-current', 'location');
        } else {
          link.removeAttribute('aria-current');
        }
      });
      keepRailLinkVisible(
        links.find((l) => l.closest('.nb-toc--rail') && l.getAttribute('aria-current'))
      );
    }

    if (crumbSection && crumbLabel) {
      const pastTitle = title ? title.getBoundingClientRect().bottom < offset : true;
      const info = active ? meta.get(active) : undefined;
      if (info && pastTitle) {
        crumbSection.hidden = false;
        crumbSection.dataset.kind = info.kind;
        if (crumbLabel.textContent !== info.crumb) crumbLabel.textContent = info.crumb;
      } else {
        crumbSection.hidden = true;
      }
    }
  };

  const schedule = () => {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(update);
  };

  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });

  links.forEach((link) => {
    link.addEventListener('click', () => {
      flash(document.getElementById(decodeURIComponent(link.hash.slice(1))));
      const details = link.closest('details');
      if (details) details.open = false;
    });
  });

  if (window.location.hash) {
    flash(document.getElementById(decodeURIComponent(window.location.hash.slice(1))));
  }

  update();
}
