/* Adri y Luis · 28.08.2027 */

// ─── Datos que hay que completar ────────────────────────────────────────────
const CONFIG = {
  // Hora de la ceremonia (hora de España en verano, +02:00). Cambiadla cuando la tengáis.
  boda: '2027-08-28T12:30:00+02:00',
  // Enlace al formulario de confirmación. Mientras esté vacío, el botón avisa de que llegará pronto.
  formulario: '',
};
// ────────────────────────────────────────────────────────────────────────────

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = document.documentElement;
const SVG_NS = 'http://www.w3.org/2000/svg';

/* ─── Sobre ─── */
function setupEnvelope() {
  const stage = document.getElementById('sobre');
  const main = document.getElementById('invitacion');
  if (!stage) return;

  root.classList.add('is-sealed');
  main.inert = true;
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);

  const button = document.getElementById('abrir');

  let opened = false;
  const open = () => {
    if (opened) return;
    opened = true;
    stage.classList.add('is-opening');
    const total = reduceMotion ? 50 : 1500;
    window.setTimeout(() => {
      stage.classList.add('is-gone');
      root.classList.remove('is-sealed');
      main.inert = false;
      revealCover();
      const target = location.hash && document.querySelector(location.hash);
      if (target && target.id !== 'sobre') target.scrollIntoView();
      window.setTimeout(() => stage.remove(), 800);
    }, total);
  };
  button.addEventListener('click', open);
}

/* ─── Ilustraciones que se dibujan ───
   Los dibujos del moodboard son trazos rellenos. Para que parezca que se dibujan,
   cada contorno se recorre con una máscara de trazo grueso que va avanzando. */
const inkCache = new Map();
let maskId = 0;

function fetchInk(name) {
  if (!inkCache.has(name)) {
    inkCache.set(name, fetch(`assets/ink/${name}.svg`).then((r) => (r.ok ? r.text() : '')));
  }
  return inkCache.get(name);
}

async function mountInk(el) {
  const markup = await fetchInk(el.dataset.ink);
  if (!markup) return;
  el.innerHTML = markup;
  const svg = el.querySelector('svg');
  if (!svg) return;
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('preserveAspectRatio', 'xMidYMax meet');
  if (reduceMotion) { el.classList.add('is-drawn'); return; }

  const vb = svg.viewBox.baseVal;
  const pad = Math.max(vb.width, vb.height) * 0.05;
  const id = `tinta-${++maskId}`;
  const mask = document.createElementNS(SVG_NS, 'mask');
  mask.setAttribute('id', id);
  mask.setAttribute('maskUnits', 'userSpaceOnUse');
  mask.setAttribute('x', vb.x - pad);
  mask.setAttribute('y', vb.y - pad);
  mask.setAttribute('width', vb.width + pad * 2);
  mask.setAttribute('height', vb.height + pad * 2);

  const strokeW = Number(el.dataset.stroke || 7);
  const group = document.createElementNS(SVG_NS, 'g');
  group.setAttribute('fill', 'none');
  group.setAttribute('stroke', '#fff');
  group.setAttribute('stroke-width', strokeW);
  group.setAttribute('stroke-linecap', 'round');
  group.setAttribute('stroke-linejoin', 'round');

  const art = document.createElementNS(SVG_NS, 'g');
  const strokes = [];
  [...svg.querySelectorAll('path')].forEach((path) => {
    const d = path.getAttribute('d') || '';
    d.split(/(?=M)/).forEach((sub) => {
      if (sub.trim().length < 4) return;
      const s = document.createElementNS(SVG_NS, 'path');
      s.setAttribute('d', sub);
      s.setAttribute('pathLength', '1');
      s.setAttribute('stroke-dasharray', '1 1');
      s.setAttribute('stroke-dashoffset', '1');
      group.appendChild(s);
      strokes.push(s);
    });
    art.appendChild(path);
  });

  mask.appendChild(group);
  const defs = document.createElementNS(SVG_NS, 'defs');
  defs.appendChild(mask);
  svg.appendChild(defs);
  art.setAttribute('mask', `url(#${id})`);
  svg.appendChild(art);

  el._ink = { strokes, art };
  if (el.dataset.pending === 'draw') drawInk(el);
}

function drawInk(el) {
  const ink = el._ink;
  if (!ink) { el.dataset.pending = 'draw'; return; }
  if (el.classList.contains('is-drawn')) return;
  el.classList.add('is-drawn');

  const total = Number(el.dataset.pace || Math.min(2200, 900 + ink.strokes.length * 18));
  const n = ink.strokes.length;
  const each = total * 0.55;
  ink.strokes.forEach((s, i) => {
    const delay = n > 1 ? (i / (n - 1)) * (total - each) : 0;
    s.style.transition = `stroke-dashoffset ${each}ms cubic-bezier(.45,.05,.35,1) ${delay}ms`;
  });
  requestAnimationFrame(() => requestAnimationFrame(() => {
    ink.strokes.forEach((s) => s.setAttribute('stroke-dashoffset', '0'));
  }));
  // Garantía: pase lo que pase, el dibujo queda completo.
  window.setTimeout(() => ink.art.removeAttribute('mask'), total + 300);
}

/* ─── Apariciones ─── */
function setupReveal() {
  const inks = [...document.querySelectorAll('.ink[data-ink]')];
  inks.forEach(mountInk);

  if (reduceMotion || !('IntersectionObserver' in window)) {
    document.querySelectorAll('.rise, .calendar').forEach((n) => n.classList.add('is-in'));
    return;
  }

  const io = new IntersectionObserver((entries) => {
    const entering = entries.filter((e) => e.isIntersecting).map((e) => e.target);
    entering
      .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)
      .forEach((node, i) => {
        node.style.setProperty('--d', `${i * 110}ms`);
        node.classList.add('is-in');
        if (node.matches('.ink')) drawInk(node);
        node.querySelectorAll?.('.ink').forEach(drawInk);
        io.unobserve(node);
      });
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0.15 });

  document.querySelectorAll('main .rise, .calendar').forEach((n) => {
    if (!n.closest('#portada')) io.observe(n);
  });
  // Ilustraciones que no están dentro de un bloque que aparece
  inks.filter((el) => !el.closest('.rise') && !el.closest('#portada')).forEach((n) => io.observe(n));
}

function revealCover() {
  const cover = document.getElementById('portada');
  cover.querySelectorAll('.ink').forEach((el, i) => window.setTimeout(() => drawInk(el), i * 250));
  cover.querySelectorAll('.rise').forEach((n, i) => {
    n.style.setProperty('--d', `${700 + i * 140}ms`);
    n.classList.add('is-in');
  });
}

/* ─── Cuenta atrás ─── */
function setupCountdown() {
  const clock = document.getElementById('cuenta');
  const done = document.getElementById('cuenta-fin');
  const target = new Date(CONFIG.boda).getTime();
  const units = {
    d: clock.querySelector('[data-unit="d"]'),
    h: clock.querySelector('[data-unit="h"]'),
    m: clock.querySelector('[data-unit="m"]'),
  };
  const dayKey = (t) => new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', dateStyle: 'short' }).format(t);

  const tick = () => {
    const now = Date.now();
    const diff = target - now;
    if (diff <= 0) {
      clock.hidden = true;
      done.hidden = false;
      done.textContent = dayKey(now) === dayKey(target) ? '¡Hoy nos casamos!' : '¡Gracias por brindar con nosotros!';
      document.getElementById('cuenta-titulo').hidden = true;
      return;
    }
    const mins = Math.floor(diff / 60000);
    units.d.textContent = Math.floor(mins / 1440);
    units.h.textContent = Math.floor((mins % 1440) / 60);
    units.m.textContent = mins % 60;
    window.setTimeout(tick, 60000 - (now % 60000) + 50);
  };
  tick();
}

/* ─── Confirmar asistencia ─── */
function setupRsvp() {
  const link = document.getElementById('rsvp');
  const status = document.getElementById('rsvp-estado');
  if (CONFIG.formulario) {
    link.href = CONFIG.formulario;
    link.target = '_blank';
    link.rel = 'noopener';
    return;
  }
  link.setAttribute('aria-disabled', 'true');
  link.setAttribute('aria-describedby', 'rsvp-estado');
  status.hidden = false;
  link.addEventListener('click', (e) => e.preventDefault());
}

/* ─── Copiar IBAN y códigos ─── */
function setupCopy() {
  const live = document.getElementById('aviso');
  document.querySelectorAll('[data-copy]').forEach((button) => {
    const label = button.querySelector('[data-label]');
    const original = label.textContent;
    button.addEventListener('click', async () => {
      const source = document.querySelector(button.dataset.copy);
      const text = source.textContent.replace(/[[\]]/g, '').trim();
      let ok = false;
      try {
        await navigator.clipboard.writeText(text);
        ok = true;
      } catch {
        const area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        ok = document.execCommand('copy');
        area.remove();
      }
      label.textContent = ok ? 'Copiado' : 'No se ha podido copiar';
      live.textContent = ok ? `${original.replace('Copiar ', '')} copiado` : 'No se ha podido copiar. Mantén pulsado el texto para copiarlo.';
      window.clearTimeout(button._t);
      button._t = window.setTimeout(() => { label.textContent = original; }, 2200);
    });
  });
}

setupEnvelope();
setupReveal();
setupCountdown();
setupRsvp();
setupCopy();
