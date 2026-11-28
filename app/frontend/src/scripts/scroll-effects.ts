/**
 * Efectos de scroll sin dependencias:
 *  - Un único IntersectionObserver para el reveal de [data-reveal].
 *  - Barra de progreso de lectura bajo el header (transform: scaleX).
 * Ambos respetan prefers-reduced-motion y no dependen de librerías.
 */

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

function initReveal(): void {
  const items = document.querySelectorAll<HTMLElement>("[data-reveal]");
  if (items.length === 0) return;

  const showAll = (): void => items.forEach((el) => el.classList.add("is-visible"));

  if (reducedMotion.matches || !("IntersectionObserver" in window)) {
    showAll();
    return;
  }

  const observer = new IntersectionObserver(
    (entries, obs) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-visible");
        obs.unobserve(entry.target);
      }
    },
    { rootMargin: "0px 0px -6% 0px", threshold: 0.05 },
  );

  items.forEach((el) => observer.observe(el));
}

function initProgress(): void {
  const bar = document.querySelector<HTMLElement>("[data-scroll-progress]");
  if (!bar) return;

  let ticking = false;

  const update = (): void => {
    const root = document.documentElement;
    const max = root.scrollHeight - window.innerHeight;
    const progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    bar.style.transform = `scaleX(${progress.toFixed(4)})`;
    ticking = false;
  };

  const onScroll = (): void => {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(update);
  };

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
  update();
}

initReveal();
initProgress();
