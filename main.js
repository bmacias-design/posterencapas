const $ = s => document.querySelector(s);
const track = $('#track'), world = $('#world'), bar = $('#bar');
const song = $('#song');
const layers = [...document.querySelectorAll('.layer')];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

const DEPTH = 3300;            // profundidad total hasta el álbum
let target = 0, p = 0, mx = 0, my = 0, pulse = 0;

layers.forEach(l => l.style.setProperty('--z', l.dataset.z + 'px'));

addEventListener('scroll', () => {
  const max = track.offsetHeight - innerHeight;
  target = Math.min(1, Math.max(0, scrollY / max));
}, { passive: true });

addEventListener('pointermove', e => {
  mx = e.clientX / innerWidth - .5;
  my = e.clientY / innerHeight - .5;
}, { passive: true });

/* ---------- Audio (solo "Breathe") ---------- */
let ctx, analyser, data;
function setupAudio() {
  // Con file:// el navegador silencia el audio si pasa por el analizador
  if (location.protocol === 'file:') return;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const src = ctx.createMediaElementSource(song);
    analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    src.connect(analyser);
    analyser.connect(ctx.destination);
    data = new Uint8Array(analyser.frequencyBinCount);
  } catch (e) { analyser = null; }
}

function start() {
  if (!ctx) setupAudio();
  if (ctx && ctx.state === 'suspended') ctx.resume();
  song.play().then(() => {
    ['pointerdown', 'keydown', 'touchend'].forEach(e => removeEventListener(e, start));
  }).catch(() => {});
}
// Intenta sonar al cargar; si el navegador lo bloquea, arranca con el primer toque o tecla
start();
['pointerdown', 'keydown', 'touchend'].forEach(e => addEventListener(e, start));

/* ---------- Bucle de render ---------- */
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

function frame(t) {
  p += (target - p) * (reduce ? 1 : .08);
  const cam = p * DEPTH;

  world.style.transform =
    `rotateX(${my * -3}deg) rotateY(${mx * 4}deg) translateZ(${cam}px)`;

  // Cada capa se desvanece al pasar la cámara y aparece desde la distancia
  for (const l of layers) {
    const d = +l.dataset.z + cam;
    const near = d > 250 ? clamp(1 - (d - 250) / 350) : 1;
    const far = clamp((d + 2600) / 1000);
    const o = Math.min(near, far);
    l.style.opacity = o;
    l.style.visibility = o < .01 ? 'hidden' : 'visible';
  }

  // Pulso de luz: sigue la música; si no hay análisis, respira cada ~4 s
  let v = 0;
  if (!song.paused && !reduce) {
    if (analyser) {
      analyser.getByteFrequencyData(data);
      let s = 0; for (let i = 0; i < 24; i++) s += data[i];
      v = s / 24 / 255;
    }
    if (v === 0) v = .5 + .5 * Math.sin(t / 640);
  }
  pulse += (v - pulse) * .15;
  document.documentElement.style.setProperty('--pulse', pulse.toFixed(3));

  bar.style.width = (p * 100) + '%';
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);