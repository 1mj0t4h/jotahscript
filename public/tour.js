// Guided "Help" tour: spotlights each part of the app, step by step.
// Steps 2–5 show the game view with invented demo text, then everything is restored.
const $ = (id) => document.getElementById(id);
const panel = $('panel');

const DEMO_LINES = `
  <div class="line"><span class="word done"><span class="letter correct">H</span><span class="letter correct">e</span><span class="letter correct">l</span><span class="letter correct">l</span><span class="letter correct">o</span></span><span class="word shown"><span class="letter correct">b</span><span class="letter correct">l</span><span class="letter">u</span><span class="letter">e</span></span><span class="word">sky</span><span class="word">above</span></div>
  <div class="line"><span class="word">we</span><span class="word">sing</span><span class="word">along</span></div>`;

const STEPS = [
  { target: () => document.querySelector('.list-area'), demo: false, title: 'Elige una canción',
    text: 'Haz clic en cualquier canción de la lista. Puedes buscar por nombre, artista o idioma, o filtrar con las banderas.' },
  { target: () => $('typing'), demo: true, title: 'Escribe la primera palabra',
    text: 'Pulsa <b>enter</b> para empezar y escribe la letra mientras suena. Cada letra correcta se pone en verde y con <b>espacio</b> pasas a la siguiente palabra.' },
  { target: () => document.querySelector('.song-info'), demo: true, title: 'La música te espera',
    text: 'Si te quedas atrás, la canción se detiene hasta que sigas escribiendo. Aquí te avisamos qué palabra te falta.' },
  { target: () => document.querySelector('.controls'), demo: true, title: 'Tus controles',
    text: 'Baja o sube la <b>velocidad</b> (- / +), retrocede o adelanta 3s (← / →), pausa con <b>enter</b> o reinicia con <b>ctrl r</b>.' },
  { target: () => $('ctl-home'), demo: true, title: 'Volver al inicio',
    text: 'Con este botón, o la tecla <b>esc</b>, regresas a la lista de canciones.' },
];

let step = -1;
let saved = null;
let root, hole, card;

function enterDemo() {
  if (saved) return;
  saved = { title: $('song-title').innerHTML, status: $('status').innerHTML, lines: $('lines').innerHTML, bar: $('bar').style.width };
  panel.classList.add('playing', 'tour-demo');
  $('song-title').innerHTML = '<b>Canción de ejemplo</b><span>Artista</span><small>(English)</small>';
  $('status').innerHTML = 'Te falta escribir <b>“blue”</b>';
  $('lines').innerHTML = DEMO_LINES;
  $('bar').style.width = '18%';
}

function exitDemo() {
  if (!saved) return;
  panel.classList.remove('playing', 'tour-demo');
  $('song-title').innerHTML = saved.title;
  $('status').innerHTML = saved.status;
  $('lines').innerHTML = saved.lines;
  $('bar').style.width = saved.bar;
  saved = null;
}

function place() {
  const s = STEPS[step];
  const el = s.target();
  if (!el) return;
  const r = el.getBoundingClientRect();
  const pad = 6;
  Object.assign(hole.style, { top: `${r.top - pad}px`, left: `${r.left - pad}px`, width: `${r.width + pad * 2}px`, height: `${r.height + pad * 2}px` });

  const cw = card.offsetWidth, ch = card.offsetHeight, gap = 14, vw = innerWidth, vh = innerHeight;
  let top;
  if (r.bottom + pad + gap + ch <= vh - 8) top = r.bottom + pad + gap;
  else if (r.top - pad - gap - ch >= 8) top = r.top - pad - gap - ch;
  else top = Math.max(8, Math.min(vh - ch - 8, r.top + r.height / 2 - ch / 2));
  const left = Math.max(16, Math.min(vw - cw - 16, r.left + r.width / 2 - cw / 2));
  Object.assign(card.style, { top: `${top}px`, left: `${left}px` });
}

function show(i) {
  step = i;
  const s = STEPS[i];
  if (s.demo) enterDemo(); else exitDemo();
  const last = i === STEPS.length - 1;
  card.innerHTML = `
    <div class="tour-step">Paso ${i + 1} de ${STEPS.length}</div>
    <h3>${s.title}</h3>
    <p>${s.text}</p>
    <div class="tour-nav">
      <div class="tour-dots">${STEPS.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>
      ${last ? '' : '<button class="tour-skip" data-go="close">Saltar</button>'}
      ${i > 0 ? '<button data-go="prev">Anterior</button>' : ''}
      <button class="tour-next" data-go="${last ? 'close' : 'next'}">${last ? '¡Entendido!' : 'Siguiente'}</button>
    </div>`;
  place();
  card.querySelector('.tour-next').focus({ preventScroll: true });
}

function close() {
  exitDemo();
  root?.remove();
  root = null;
  step = -1;
  window.removeEventListener('keydown', onKey, true);
  window.removeEventListener('resize', place);
  $('help-btn').focus({ preventScroll: true });
}

function go(action) {
  if (action === 'next' && step < STEPS.length - 1) show(step + 1);
  else if (action === 'prev' && step > 0) show(step - 1);
  else if (action === 'close' || action === 'next') close();
}

function onKey(e) {
  const action = { Escape: 'close', ArrowRight: 'next', Enter: 'next', ArrowLeft: 'prev' }[e.key];
  e.stopImmediatePropagation();
  if (e.key === 'Tab') return;
  e.preventDefault();
  if (action) go(action);
}

function open() {
  if (root || panel.classList.contains('playing')) return;
  root = document.createElement('div');
  root.className = 'tour';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'Cómo usar jotahscript');
  root.innerHTML = '<div class="tour-hole"></div><div class="tour-card"></div>';
  document.body.appendChild(root);
  hole = root.querySelector('.tour-hole');
  card = root.querySelector('.tour-card');
  card.addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go); });
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('resize', place);
  show(0);
}

$('help-btn').addEventListener('click', open);
