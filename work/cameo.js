// Tab cameo loader (Rift Rascal card). Tiny on purpose: the 3D module (three.js + Tab's rig) is only fetched when the
// card is about to scroll into view, only if WebGL works, and the animation pauses when off screen or the tab is hidden.
// Reduced motion: Tab stands still, waving, at the side of the portrait. Any failure leaves the card exactly as it was.
(() => {
  const host = document.querySelector('[data-tab-cameo]');
  if (!host || !('IntersectionObserver' in window)) return;
  try {
    const c = document.createElement('canvas');
    if (!(c.getContext('webgl2') || c.getContext('webgl'))) return;
  } catch (e) { return; }
  const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cameo = null, loading = false, visible = false;
  const sync = () => { if (cameo) cameo.setActive(visible && !document.hidden); };
  const io = new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    if (visible && !cameo && !loading) {
      loading = true;
      import('./tab-cameo-3d.js')
        .then((m) => { cameo = m.mount(host, { still }); host.classList.add('on'); sync(); })
        .catch(() => { host.remove(); io.disconnect(); });
    }
    sync();
  }, { rootMargin: '160px 0px' });
  io.observe(host);
  document.addEventListener('visibilitychange', sync);
})();
