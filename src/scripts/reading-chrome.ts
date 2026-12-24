export function initReadingChrome() {
  const w = window as Window & { __xtReadingChromeBound?: boolean };
  if (w.__xtReadingChromeBound) return;
  w.__xtReadingChromeBound = true;

  const bar = document.querySelector<HTMLElement>('[data-reading-progress]');
  const button = document.querySelector<HTMLButtonElement>('[data-scroll-top]');
  if (!bar && !button) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let ticking = false;

  const update = () => {
    ticking = false;
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const progress = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
    if (bar) bar.style.transform = `scaleX(${progress})`;
    if (button) button.classList.toggle('is-visible', window.scrollY > 600);
  };

  const schedule = () => {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(update);
  };

  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });
  window.addEventListener('pageshow', update);
  button?.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
  });

  update();
}
