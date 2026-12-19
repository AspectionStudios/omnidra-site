// The soundtrack, when supplied, is muxed into the video. Enable its control with data-sound.
const film = document.querySelector('#bay-film');
const controls = document.querySelector('#bay-controls');
const toggle = controls.querySelector('button');
const sound = controls.querySelector('[data-audio]');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let enabled = !motion.matches, visible = false, context, gain, pending = false;

function fade() {
  pending = false;
  if (!gain) return;
  const r = film.getBoundingClientRect();
  const dy = Math.abs(r.top + r.height / 2 - innerHeight / 2);
  const proximity = Math.max(0, 1 - dy / ((innerHeight + r.height) / 2));
  const level = proximity * proximity * (3 - 2 * proximity);
  const audible = visible && enabled && !document.hidden && !film.muted;
  gain.gain.setTargetAtTime(audible ? level : 0, context.currentTime, 0.07);
}
function scheduleFade() {
  if (!pending && gain) {
    pending = true;
    requestAnimationFrame(fade);
  }
}
function sync() {
  toggle.textContent = enabled ? 'Ⅱ  Pause trailer' : '▶  Play trailer';
  if (enabled && visible && !document.hidden) {
    if (!film.hasAttribute('src')) film.src = film.dataset.src;
    film.play().catch(error => {
      if (error.name === 'NotAllowedError') {
        enabled = false;
        sync();
      }
    });
  } else film.pause();
  fade();
}
film.addEventListener('playing', () => { film.hidden = false; });
film.addEventListener('error', () => {
  film.hidden = true;
  controls.hidden = true;
});
toggle.onclick = () => { enabled = !enabled; sync(); };
sound.hidden = !film.hasAttribute('data-sound') || !window.AudioContext;
sound.onclick = async () => {
  if (!context) {
    context = new AudioContext();
    gain = context.createGain();
    gain.gain.value = 0;
    context.createMediaElementSource(film).connect(gain).connect(context.destination);
  }
  context.resume();
  film.muted = !film.muted;
  sound.textContent = film.muted ? 'Sound off' : 'Sound on';
  sound.setAttribute('aria-pressed', String(!film.muted));
  if (!film.muted) enabled = true;
  sync();
};
if ('IntersectionObserver' in window && film.canPlayType('video/mp4')) {
  controls.hidden = false;
  new IntersectionObserver(entries => {
    visible = entries[entries.length - 1].isIntersecting;
    sync();
  }).observe(film.parentElement);
  motion.addEventListener('change', () => { enabled = !motion.matches; sync(); });
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('scroll', scheduleFade, {passive:true});
  window.addEventListener('resize', scheduleFade);
  sync();
}
