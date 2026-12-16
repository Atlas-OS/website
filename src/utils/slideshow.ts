const SLIDE_DURATION_MS = 5000;
const MIN_SWIPE_DISTANCE = 50;

const SLIDE_ACTIVE = 'opacity-100';
const SLIDE_INACTIVE = 'opacity-0';
const DOT_ACTIVE = 'bg-white';
const DOT_INACTIVE = 'bg-white/30';

/**
 * Auto-advancing testimonial slideshow with dot navigation and touch swipe support.
 * Pauses on hover or focus, off screen, or in a hidden tab, and honours reduced motion by
 * never auto-advancing. The current slide's control carries `aria-current`.
 */
export function initSlideshow(signal: AbortSignal): void {
  const container = document.getElementById('player-slideshow-container');
  const slideshow = document.getElementById('player-slideshow');
  const dotsContainer = document.getElementById('slideshow-dots');
  const controls = container?.querySelector<HTMLElement>('[data-player-controls]');
  const rotate = controls?.querySelector<HTMLButtonElement>('[data-rotate]');
  const status = container?.querySelector('[data-player-status]');
  if (!container || !slideshow || !dotsContainer || !controls || !rotate) return;

  const slides = [...slideshow.querySelectorAll<HTMLElement>('.player-slide')];
  if (slides.length === 0) return;

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let paused = false;
  let current = 0;
  let timer: number | undefined;
  let touchStart: { x: number; y: number } | null = null;
  // Keep the current player's links in place during pointer and keyboard interaction.
  let onScreen = true;
  let hovered = false;

  const dots = slides.map((slide, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'nav-dot-button relative cursor-pointer p-1.5';
    button.setAttribute('aria-label', `Show ${slide.dataset.proName}`);

    const indicator = document.createElement('span');
    indicator.className = `line-indicator pointer-events-none block h-0.5 w-6 transition-colors duration-300 ${DOT_INACTIVE}`;
    indicator.setAttribute('aria-hidden', 'true');
    button.append(indicator);

    button.addEventListener(
      'click',
      () => {
        select(index);
      },
      { signal },
    );

    return indicator;
  });

  dotsContainer.replaceChildren(...dots.map(dot => dot.parentElement!));

  function show(index: number): void {
    current = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => {
      const isActive = i === current;
      slide.inert = !isActive;
      slide.classList.toggle(SLIDE_ACTIVE, isActive);
      slide.classList.toggle(SLIDE_INACTIVE, !isActive);
      slide.style.zIndex = isActive ? '10' : '0';
      dots[i]?.classList.toggle(DOT_ACTIVE, isActive);
      dots[i]?.classList.toggle(DOT_INACTIVE, !isActive);
      dots[i]?.parentElement?.setAttribute('aria-current', String(isActive));
    });
  }

  function stop(): void {
    window.clearInterval(timer);
    timer = undefined;
  }

  function start(): void {
    if (
      motion.matches ||
      paused ||
      touchStart ||
      !onScreen ||
      ((hovered || container?.matches(':focus-within')) && !rotate?.matches(':focus')) ||
      document.visibilityState === 'hidden'
    )
      return;
    stop();
    timer = window.setInterval(() => show(current + 1), SLIDE_DURATION_MS);
  }

  function restart(): void {
    stop();
    start();
  }

  const select = (index: number) => {
    show(index);
    if (status) status.textContent = slides[current]?.dataset.proName ?? '';
    restart();
  };

  controls.hidden = false;
  controls
    .querySelector('[data-prev]')
    ?.addEventListener('click', () => select(current - 1), { signal });
  controls
    .querySelector('[data-next]')
    ?.addEventListener('click', () => select(current + 1), { signal });
  rotate.addEventListener(
    'click',
    () => {
      paused = !paused;
      rotate.toggleAttribute('data-paused', paused);
      rotate.setAttribute('aria-label', paused ? 'Resume slideshow' : 'Pause slideshow');
      restart();
    },
    { signal },
  );
  motion.addEventListener('change', restart, { signal });
  dotsContainer.addEventListener(
    'keydown',
    event => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const index = dots.findIndex(dot => dot.parentElement === event.target);
      if (index < 0) return;
      const target = new Map([
        ['ArrowLeft', index - 1],
        ['ArrowRight', index + 1],
        ['Home', 0],
        ['End', slides.length - 1],
      ]).get(event.key);
      if (target === undefined) return;
      event.preventDefault();
      select(target);
      dots[current]?.parentElement?.focus({ preventScroll: true });
    },
    { signal },
  );
  container.addEventListener('focusin', stop, { signal });
  container.addEventListener(
    'focusout',
    event => {
      if (!(event.relatedTarget instanceof Node && container.contains(event.relatedTarget)))
        start();
    },
    { signal },
  );

  container.addEventListener(
    'mouseenter',
    () => {
      hovered = true;
      stop();
    },
    { signal },
  );
  container.addEventListener(
    'mouseleave',
    () => {
      hovered = false;
      start();
    },
    { signal },
  );

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      const entry = entries[entries.length - 1];
      if (!entry) return;
      onScreen = entry.isIntersecting;
      if (onScreen) start();
      else stop();
    });
    observer.observe(container);
    signal.addEventListener('abort', () => observer.disconnect(), { once: true });
  }
  document.addEventListener('visibilitychange', restart, { signal });

  container.addEventListener(
    'touchstart',
    event => {
      const touch = event.touches[0];
      if (event.touches.length !== 1 || !touch) {
        touchStart = null;
        return;
      }
      touchStart = { x: touch.clientX, y: touch.clientY };
      stop();
    },
    { passive: true, signal },
  );

  // CSS leaves vertical panning and pinch zoom to the browser. A cancelled swipe never changes players.
  container.addEventListener(
    'touchcancel',
    () => {
      touchStart = null;
      start();
    },
    { passive: true, signal },
  );
  container.addEventListener(
    'touchend',
    event => {
      const touch = event.changedTouches[0];
      const origin = touchStart;
      touchStart = null;
      if (!origin || !touch) {
        start();
        return;
      }

      const deltaX = touch.clientX - origin.x;
      const deltaY = touch.clientY - origin.y;
      if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > MIN_SWIPE_DISTANCE) {
        select(deltaX < 0 ? current + 1 : current - 1);
        return;
      }
      start();
    },
    { passive: true, signal },
  );

  signal.addEventListener('abort', stop, { once: true });

  show(0);
  start();
}
