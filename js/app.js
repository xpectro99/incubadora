/* Incubadora · seguimiento de la incubación */
'use strict';

/* ============ Utilidades de fecha ============ */
const DAY = 864e5;
const pad = n => String(n).padStart(2, '0');
const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const noon = d => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
const addDays = (d, n) => { const x = noon(d); x.setDate(x.getDate() + n); return x; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const fmtLong = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
const fmtShort = new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
const fmtDM = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });
const fmtMonth = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' });
const fmtTime = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit' });
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const dm = d => fmtDM.format(d).replace('.', '');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num1 = v => v.toFixed(1).replace('.', ',');

/* Fecha de hoy (se puede simular con ?hoy=AAAA-MM-DD para revisar otros días). */
const params = new URLSearchParams(location.search);
const NOW = params.get('hoy') ? fromKey(params.get('hoy')) : new Date();
const today = () => noon(NOW);

/* ============ Estado ============ */
const STORE = 'incubadora.v1';
const DEFAULT_START = '2026-12-13';

function newEgg(n) {
  return { id: 'e' + n, n, breed: breedOfNumber(n), name: '', state: 'unknown', candles: {}, notes: '', log: [], discarded: null };
}
function defaultEggs() {
  return Array.from({ length: 10 }, (_, i) => newEgg(i + 1));
}

/* Pasa los datos antiguos a la numeración real de la incubadora y al seguimiento individual. */
function migrateEggs(s) {
  if (s.eggsV2) return;
  s.eggs.forEach(e => {
    if (e.n >= 1 && e.n <= 10) e.breed = breedOfNumber(e.n);
    if (/^(Sedosa|Ponedora|Huevo) \d+$/.test(e.name || '')) e.name = '';
    e.log = e.log || [];
    e.candles = e.candles || {};
    if (e.state === 'clear' || e.state === 'stopped') {
      e.discarded = { reason: e.state, ts: Date.now(), note: '' };
      e.state = 'unknown';
    }
    if (!('discarded' in e)) e.discarded = null;
  });
  s.eggsV2 = true;
}
const eggName = e => e.name || `Huevo ${e.n}`;
const breedLabel = e => e.breed === 'sedosa' ? 'Sedosa de Japón' : 'Ponedora';
const eggStatus = e => e.discarded ? 'discarded' : e.state;
const sortedEggs = () => S.eggs.slice().sort((a, b) => a.n - b.n);

let S = load();
localStorage.setItem(STORE, JSON.stringify(S));
function load() {
  const raw = localStorage.getItem(STORE);
  // Copia intacta de lo que había antes de esta versión: solo se crea una vez y nunca se sobrescribe.
  try { if (raw && !localStorage.getItem(STORE + '.copia-v6')) localStorage.setItem(STORE + '.copia-v6', raw); } catch (e) { /* sin espacio */ }
  try {
    const s = JSON.parse(raw);
    if (s && s.eggs) {
      // La incubadora de Noelia gira sola los huevos: se activa una vez en los datos ya guardados.
      if (!s.autoTurnSet) { s.autoTurn = true; s.autoTurnSet = true; }
      migrateEggs(s);
      return Object.assign({ start: DEFAULT_START, name: 'Noelia', autoTurn: true, tasks: {}, logs: [], notes: {}, hideInstall: false }, s);
    }
  } catch (e) { /* ilegible */ }
  // Si había datos que no se pueden leer, se apartan en lugar de perderse.
  if (raw) { try { localStorage.setItem(STORE + '.ilegible-' + Date.now(), raw); } catch (e) { /* sin espacio */ } }
  return { start: DEFAULT_START, name: 'Noelia', autoTurn: true, autoTurnSet: true, eggsV2: true, eggs: defaultEggs(), tasks: {}, logs: [], notes: {}, hideInstall: false };
}
function save() { localStorage.setItem(STORE, JSON.stringify(S)); }

const start = () => fromKey(S.start);
const dayIndex = d => Math.round((noon(d) - start()) / DAY);
const dateOfDay = n => addDays(start(), n);
const todayIdx = () => dayIndex(today());
const phaseOf = d => d < 0 ? null : d <= 17 ? PHASES[0] : d <= 20 ? PHASES[1] : PHASES[2];
const phaseColor = d => (phaseOf(d) || PHASES[0]).color;


/* ============ Paleta que evoluciona: rosa pastel → oro rosa → dorado (día de eclosión) ============ */
const PALETTES = [
  { bg: '#FBE8EE', bg2: '#F4D6E0', card: '#FFF7FA', card2: '#FCEDF2', accent: '#A2446A', gold: '#94632A', ink: '#3A1F29' },
  { bg: '#F8E3DA', bg2: '#EFD0C3', card: '#FFF8F4', card2: '#FBEBE4', accent: '#93513D', gold: '#8C6326', ink: '#3A231B' },
  { bg: '#F7EBCF', bg2: '#EEDCAF', card: '#FFFAEC', card2: '#FBF1D8', accent: '#7C5C12', gold: '#7C5C12', ink: '#33270C' }
];
const hex2rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const rgb2hex = c => '#' + c.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
const mixHex = (a, b, t) => { const A = hex2rgb(a), B = hex2rgb(b); return rgb2hex(A.map((v, i) => v + (B[i] - v) * t)); };

function applyTheme() {
  const t = clamp(todayIdx() / 21, 0, 1);
  const [P, Q, k] = t <= .5 ? [PALETTES[0], PALETTES[1], t / .5] : [PALETTES[1], PALETTES[2], (t - .5) / .5];
  const c = {};
  Object.keys(P).forEach(key => c[key] = mixHex(P[key], Q[key], k));
  const r = document.documentElement.style;
  const set = (n, v) => r.setProperty(n, v);
  set('--bg', c.bg); set('--bg-2', c.bg2); set('--card', c.card); set('--card-2', c.card2);
  set('--ink', c.ink);
  set('--ink-2', mixHex(c.ink, c.bg, .15));
  set('--ink-3', mixHex(c.ink, c.bg, .26));
  set('--ink-4', mixHex(c.ink, c.bg, .62));
  set('--clay', c.accent); set('--clay-soft', mixHex(c.accent, c.card, .88));
  set('--gold', c.gold); set('--gold-soft', mixHex(c.gold, c.card, .86));
  // Colores fijos de las fases: rosa, oro rosa y dorado
  set('--sage', '#A2446A'); set('--sage-soft', '#F6DCE5');
  set('--slate', '#93513D'); set('--slate-soft', '#F2DCD3');
  set('--hatch', '#7C5C12');
  set('--rose', '#A8383F'); set('--rose-soft', '#F6D9DA');
  set('--line', `${mixHex(c.ink, c.bg, .5)}26`); set('--line-2', `${mixHex(c.ink, c.bg, .5)}14`);
  r.colorScheme = 'light';
  document.querySelectorAll('meta[name="theme-color"]').forEach(m => { m.removeAttribute('media'); m.content = c.bg; });
}

/* ============ Iconos ============ */
const ICONS = {
  egg: '<path d="M12 3c-3.9 0-7 5-7 9.6C5 16.7 8.1 21 12 21s7-4.3 7-8.4C19 8 15.9 3 12 3z"/>',
  candle: '<path d="M12 3c-1.5 2-2.4 3.4-2.4 4.8a2.4 2.4 0 0 0 4.8 0C14.4 6.4 13.5 5 12 3z"/><path d="M9 21h6M10 21V12.5h4V21"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  pip: '<path d="M12 3c-3.9 0-7 5-7 9.6C5 16.7 8.1 21 12 21s7-4.3 7-8.4C19 8 15.9 3 12 3z"/><path d="M8 11l2 2 2-2.5 2 2.5 2-2"/>',
  chick: '<circle cx="12" cy="8.5" r="4"/><path d="M6 21c0-4.4 2.7-7.4 6-7.4s6 3 6 7.4"/><path d="M16 8.5h2.2"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  thermo: '<path d="M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0z"/><path d="M12 11v6"/>',
  drop: '<path d="M12 3s6 6.6 6 11a6 6 0 0 1-12 0c0-4.4 6-11 6-11z"/>',
  rotate: '<path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v4.5h-4.5"/>',
  bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>',
  left: '<path d="M15 5l-7 7 7 7"/>',
  right: '<path d="M9 5l7 7-7 7"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  share: '<path d="M12 15V3.5M8 7.5l4-4 4 4"/><path d="M5 12v6.5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V12"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  chev: '<path d="M6 9l6 6 6-6"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  move: '<path d="M5 9c1.5-2 3-2 4.5 0s3 2 4.5 0 3-2 4.5 0M5 15c1.5-2 3-2 4.5 0s3 2 4.5 0 3-2 4.5 0"/>',
  sound: '<path d="M4 10v4h3.5L12 18V6L7.5 10z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  crack: '<path d="M12 3c-3.9 0-7 5-7 9.6C5 16.7 8.1 21 12 21s7-4.3 7-8.4C19 8 15.9 3 12 3z"/><path d="M12.5 7l-2 3.5 3 1.5-2.5 4"/>',
  scale: '<path d="M5 20h14l-1.5-11h-11z"/><circle cx="12" cy="6" r="2.2"/><path d="M10 14.5l2-2"/>',
  trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>'
};
const icon = (n, cls = '') => `<svg viewBox="0 0 24 24" class="${cls}">${ICONS[n]}</svg>`;

/* ============ Ilustración del huevo ============ */
const EGG_PATH = 'M60 5C90 5 113 30 113 64C113 104 89 146 60 146C31 146 7 104 7 64C7 30 30 5 60 5Z';
let uid = 0;

function embryoLayer(day) {
  if (day < 0) return '';
  const k = clamp(day, 0, 20);
  let g = '';
  // Venas: aparecen el día 2, plenas del 6 al 13 y se ocultan tras la masa al final.
  const vo = day < 2 ? 0 : day < 6 ? (day - 1) / 5 : day <= 13 ? 1 : Math.max(.35, 1 - (day - 13) * .12);
  if (vo > 0) {
    const veins = [
      'M60 92C45 84 30 90 18 76', 'M60 92C76 82 92 88 104 72', 'M60 92C49 106 34 112 24 124',
      'M60 92C72 108 86 112 98 124', 'M60 92C57 72 49 58 40 46', 'M60 92C66 72 75 58 84 46',
      'M31 87C26 96 20 100 13 102', 'M90 86C96 95 102 98 108 98', 'M47 66C40 62 32 62 24 60', 'M74 66C82 61 90 60 98 58'
    ];
    g += `<g opacity="${(vo * .75).toFixed(2)}" stroke="#B0402B" stroke-width="1.3" fill="none" stroke-linecap="round">` +
      veins.map(v => `<path class="vein" d="${v}"/>`).join('') + '</g>';
  }
  if (day <= 1) {
    g += `<circle cx="60" cy="92" r="${5 + day * 3}" fill="#C27A3E" opacity=".45"/><circle cx="60" cy="92" r="${2 + day}" fill="#A2502C" opacity=".6"/>`;
    return g;
  }
  // Embrión: escala progresiva y oscuridad creciente.
  const s = day >= 14 ? .95 + (k - 14) * .09 : .22 + (k - 2) * .062;
  const op = day >= 14 ? .88 : .55 + k * .02;
  const eye = day >= 4 ? `<circle cx="-6" cy="-12" r="${day < 10 ? 4.6 : 3.6}" fill="#2A0D07"/>` : '';
  const limbs = day >= 3 ? `<ellipse cx="14" cy="4" rx="5" ry="3" transform="rotate(30 14 4)" fill="url(#emb${uid})"/><ellipse cx="8" cy="20" rx="5.5" ry="3" transform="rotate(-20 8 20)" fill="url(#emb${uid})"/>` : '';
  g += `<g transform="translate(60 92) scale(${s.toFixed(3)})" opacity="${op.toFixed(2)}"><g class="embryo-float">
      <ellipse cx="5" cy="8" rx="15" ry="18" transform="rotate(-24 5 8)" fill="url(#emb${uid})"/>
      <circle cx="-3" cy="-12" r="13" fill="url(#emb${uid})"/>
      <path d="M14 22C12 30 4 32 -2 28" stroke="url(#emb${uid})" stroke-width="5" fill="none" stroke-linecap="round"/>
      ${limbs}${eye}
    </g></g>`;
  if (day >= 2 && day <= 17) g += `<circle class="heart" cx="${60 + 3 * s * 2}" cy="${92 + 6 * s}" r="${(2.2 + s * 1.6).toFixed(1)}" fill="#D2412E"/>`;
  return g;
}

function chickLayer(breed) {
  const body = breed === 'ponedora' ? '#E6C27E' : '#E9E0D0';
  const shade = breed === 'ponedora' ? '#CFA45C' : '#CFC3AE';
  const tuft = breed === 'ponedora' ? '' : `<circle cx="54" cy="30" r="6" fill="${body}"/><circle cx="62" cy="27" r="7" fill="${body}"/><circle cx="69" cy="31" r="5.5" fill="${body}"/>`;
  return `<g class="chick-pop">
    <ellipse cx="60" cy="88" rx="32" ry="30" fill="${body}"/>
    <ellipse cx="44" cy="92" rx="11" ry="16" transform="rotate(20 44 92)" fill="${shade}"/>
    ${tuft}
    <circle cx="60" cy="50" r="21" fill="${body}"/>
    <circle cx="52" cy="47" r="2.8" fill="#2A221C"/><circle cx="51" cy="46" r=".9" fill="#fff"/>
    <circle cx="68" cy="47" r="2.8" fill="#2A221C"/><circle cx="67" cy="46" r=".9" fill="#fff"/>
    <path d="M55 54L65 54L60 61Z" fill="#C98A4C"/>
    <circle cx="47" cy="56" r="3.2" fill="#E8A98F" opacity=".5"/><circle cx="73" cy="56" r="3.2" fill="#E8A98F" opacity=".5"/>
  </g>`;
}

/* Dibuja un huevo. o = { day, breed, state, kind: 'hero'|'card'|'mini', number } */
function eggSVG(o) {
  uid++;
  const id = uid;
  const shell = o.breed === 'ponedora' ? 'var(--shell-layer)' : 'var(--shell-silkie)';
  const state = o.state || 'unknown';
  const hatched = state === 'hatched';
  const defs = `<defs>
    <radialGradient id="sh${id}" cx="45%" cy="55%" r="65%">
      <stop offset="0" stop-color="${o.kind === 'hero' ? '#FFE7C2' : shell}" stop-opacity="${o.kind === 'hero' ? 1 : .9}"/>
      <stop offset=".7" stop-color="${shell}"/>
      <stop offset="1" stop-color="${shell}" stop-opacity="1"/>
    </radialGradient>
    <linearGradient id="edge${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".0"/><stop offset="1" stop-color="#5A3A1E" stop-opacity=".22"/></linearGradient>
    <radialGradient id="emb${id}" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#A9472F"/><stop offset="1" stop-color="#5E1C10"/></radialGradient>
    <clipPath id="cl${id}"><path d="${EGG_PATH}"/></clipPath>
  </defs>`;

  if (hatched) {
    const zig = 'M8 96L19 86L30 97L42 85L54 96L66 84L78 96L90 85L101 96L112 87C112 120 89 146 60 146C31 146 8 120 8 96Z';
    return `<svg viewBox="0 0 120 150">${defs}
      ${chickLayer(o.breed)}
      <path d="${zig}" fill="url(#sh${id})"/><path d="${zig}" fill="url(#edge${id})"/>
      <path d="M40 30L46 23L52 29L58 22L64 28L70 21L76 27C72 14 48 14 40 30Z" fill="${shell}" transform="rotate(-14 58 24) translate(0 -2)"/>
    </svg>`;
  }

  let inner = '';
  const gone = state === 'discarded';
  const showLife = o.kind === 'hero' || (o.kind === 'big' && !gone);
  if (showLife) {
    const d = o.day;
    const air = 20 + clamp(d, 0, 20) * 1.05;
    const tilt = d >= 18 ? 'rotate(-7 60 30)' : '';
    inner += `<g clip-path="url(#cl${id})">
      <circle cx="60" cy="96" r="44" fill="#F3B56A" opacity=".28"/>
      ${embryoLayer(d)}
      <path transform="${tilt}" d="M-10 0H130V${air}Q60 ${air + 9} -10 ${air}Z" fill="#FFF6E6" opacity=".55"/>
    </g>`;
  }
  if (gone) {
    const why = o.reason;
    if (why === 'stopped') inner += `<circle cx="60" cy="88" r="20" fill="none" stroke="#B0402B" stroke-width="3" opacity=".6"/>`;
    else if (why === 'clear') inner += `<circle cx="60" cy="92" r="16" fill="#E8B060" opacity=".35"/>`;
    else if (why === 'exploded' || why === 'cracked') inner += `<path d="M46 30L58 52L48 66L64 84L54 104L66 124" fill="none" stroke="#4A3526" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" opacity=".75"/><path d="M58 52L74 48M64 84L80 90" fill="none" stroke="#4A3526" stroke-width="2" stroke-linecap="round" opacity=".6"/>`;
    else if (why === 'smell') inner += `<path d="${EGG_PATH}" fill="#8E9A5B" opacity=".28"/>`;
  }
  if (state === 'pipped') inner += `<path d="M78 46L84 52L80 56L88 60L83 64" fill="none" stroke="#4A3526" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
  const label = o.number != null && o.kind !== 'hero' ? `<text x="60" y="${o.kind === 'mini' ? 98 : 104}" text-anchor="middle" font-family="ui-serif, Georgia, serif" font-size="${o.kind === 'mini' ? 52 : 40}" font-weight="600" fill="#4A3020" opacity="${o.kind === 'mini' ? .0 : .72}">${o.number}</text>` : '';
  const ring = o.kind === 'mini' ? `<path d="${EGG_PATH}" fill="none" stroke="${EGG_STATES[state].color}" stroke-width="9"/>` : '';

  return `<svg viewBox="0 0 120 150" ${gone && o.kind !== 'big' ? 'style="filter:grayscale(.65)"' : ''}>${defs}
    <ellipse cx="60" cy="147" rx="40" ry="4" fill="#000" opacity=".08"/>
    <path d="${EGG_PATH}" fill="url(#sh${id})"/>
    ${inner}
    <path d="${EGG_PATH}" fill="url(#edge${id})"/>
    <ellipse cx="40" cy="38" rx="11" ry="17" transform="rotate(22 40 38)" fill="#fff" opacity=".42"/>
    ${label}${ring}
  </svg>`;
}

/* ============ Navegación ============ */
let current = 'hoy';
const views = { hoy: renderHoy, cal: renderCal, huevos: renderHuevos, guia: renderGuia };

function go(view, opts = {}) {
  current = view;
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.view === view));
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  const el = document.getElementById('view-' + view);
  views[view]();
  void el.offsetWidth;
  el.classList.add('active');
  document.getElementById('view-title').textContent = el.dataset.title;
  if (!opts.keepScroll) window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
}

document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => {
  if (t.dataset.view === current) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  go(t.dataset.view);
}));

window.addEventListener('scroll', () => {
  document.querySelector('.topbar').classList.toggle('scrolled', window.scrollY > 8);
}, { passive: true });

function headerLabel() {
  const h = NOW.getHours();
  const saludo = h < 6 ? 'Buenas noches' : h < 14 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches';
  document.getElementById('today-label').textContent = `${saludo}, ${S.name} · ${fmtShort.format(today()).replace(/\./g, '')}`;
}

/* ============ HOY ============ */
let devDay = null;
let chartMode = 'temp';

function renderHoy() {
  const d = todayIdx();
  const el = document.getElementById('view-hoy');
  const ph = phaseOf(d);
  const hatchDate = dateOfDay(21);
  if (devDay === null) devDay = clamp(d, 0, 21);

  let eyebrow, numHTML, sub;
  if (d < 0) {
    eyebrow = '<span class="pill">Cuenta atrás</span>';
    numHTML = `<span class="num">${-d}</span><span class="of">${-d === 1 ? 'día para empezar' : 'días para empezar'}</span>`;
    sub = `La incubación empieza el <b>${fmtLong.format(start())}</b>.`;
  } else {
    eyebrow = `<span class="pill" style="color:${ph.color};background:color-mix(in srgb, ${ph.color} 14%, transparent)"><span class="dot"></span>${ph.name}</span>`;
    numHTML = `<span class="num">${d}</span><span class="of">/ 21 días</span>`;
    const left = 21 - d;
    if (d === 0) sub = `Hoy empieza todo. La eclosión será hacia el <b>${fmtLong.format(hatchDate)}</b>.`;
    else if (left > 1) sub = `Faltan <b>${left} días</b> para la eclosión, prevista el <b>${fmtShort.format(hatchDate).replace(/\./g, '')}</b>.`;
    else if (left === 1) sub = '<b>Mañana</b> es el día previsto de eclosión. Paciencia y tapa cerrada.';
    else if (left === 0) sub = '<b>Hoy es el gran día.</b> Escucha: puede que ya se oiga piar.';
    else if (d <= 24) sub = `Día ${d}. Algunos pollitos se retrasan: espera hasta el día 23 – 24 antes de darlos por perdidos.`;
    else sub = 'La incubación ha terminado. ¡Enhorabuena por la nidada!';
  }

  const anyHatched = S.eggs.some(e => e.state === 'hatched');
  const showChick = (d >= 21 && anyHatched) || d > 21;
  const heroEgg = showChick
    ? spinHTML((S.eggs.find(e => e.state === 'hatched') || { breed: 'sedosa' }).breed)
    : eggSVG({ kind: 'hero', day: Math.max(d, -1), breed: 'sedosa' });

  const bar = Array.from({ length: 22 }, (_, i) => {
    const cls = [i < d ? 'done' : '', i === d ? 'now' : '', MILESTONES.some(m => m.day === i && i > 0) ? 'ms' : ''].join(' ');
    return `<i class="${cls}" style="--i:${i};--c:${phaseColor(i)}"></i>`;
  }).join('');

  // Próximo hito
  const next = MILESTONES.find(m => m.day >= d);
  let nextHTML = '';
  if (next) {
    const n = next.day - d;
    nextHTML = `<div class="card next" data-day="${next.day}" style="--i:1">
      <div class="next-icon">${icon(next.icon)}</div>
      <div class="next-body">
        <div class="card-kicker">${n === 0 ? 'Hoy' : 'Próximo hito'}</div>
        <div class="next-title">${next.title}</div>
        <div class="next-date">${cap(fmtLong.format(dateOfDay(next.day)))} · día ${next.day}</div>
      </div>
      ${n > 0 ? `<div class="next-count"><div class="n">${n}</div><div class="u">${n === 1 ? 'día' : 'días'}</div></div>` : ''}
    </div>`;
  }

  // Aviso de instalación
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  const installHTML = (!standalone && !S.hideInstall) ? `<div class="card install" style="--i:0">
      ${icon('share')}
      <p class="small" style="flex:1">Para tenerla como una app: en Safari pulsa <b>Compartir</b> y después <b>Añadir a pantalla de inicio</b>.</p>
      <button class="icon-btn" id="hide-install" aria-label="Ocultar" style="width:30px;height:30px;box-shadow:none;background:var(--bg-2)">${icon('x')}</button>
    </div>` : '';

  const tip = (S.autoTurn && AUTO_TIPS[d]) || TIPS[clamp(d, 0, TIPS.length - 1)];
  const counts = countStates();

  el.innerHTML = `<div class="stagger">
    ${installHTML}
    <div class="card hero" style="--i:0">
      <div class="hero-grid">
        <div>
          ${eyebrow}
          <div class="hero-day">${numHTML}</div>
          <p class="hero-sub">${sub}</p>
        </div>
        <div class="egg-stage" id="hero-egg"><div class="halo"></div><span class="knock-text">toc, toc…</span><div class="egg-rock">${heroEgg}</div></div>
      </div>
      <button class="see3d" id="open-3d">${icon('eye')}<span>Verlo por dentro en 3D</span>${icon('right')}</button>
      <div class="daybar">${bar}</div>
      <div class="daybar-legend"><span>${dm(start())}</span><span>Bloqueo · ${dm(dateOfDay(18))}</span><span>Eclosión · ${dm(hatchDate)}</span></div>
    </div>

    ${nextHTML}

    <div class="card" style="--i:2">
      <div class="card-head">
        <div><div class="card-kicker">Dentro del huevo</div></div>
        <div class="dev-nav">
          <button id="dev-prev" aria-label="Día anterior">${icon('left')}</button>
          <button id="dev-next" aria-label="Día siguiente">${icon('right')}</button>
        </div>
      </div>
      <div id="dev-box"></div>
    </div>

    ${d >= 0 && d <= 23 ? `<div class="card" style="--i:3" id="tasks-card"></div>` : ''}

    <div class="card" style="--i:4" id="read-card"></div>

    <div class="card tip" style="--i:5">
      <div class="tip-icon">${icon('bulb')}</div>
      <div><div class="card-kicker">Consejo del día</div><p>${tip}</p></div>
    </div>

    <div class="card" style="--i:6" id="eggs-summary">
      <div class="card-head"><div><div class="card-kicker">La puesta</div><div class="card-title" style="margin-top:2px">${S.eggs.filter(e => !e.discarded).length} de ${S.eggs.length} huevos en marcha</div></div><button class="link-btn" data-go="huevos">Ver todos</button></div>
      <div class="egg-row">${sortedEggs().map((e, i) => `<button class="mini-wrap" data-id="${e.id}" aria-label="${esc(eggName(e))}"><div class="mini" style="--i:${i}">${eggSVG({ kind: 'mini', breed: e.breed, state: eggStatus(e), reason: e.discarded && e.discarded.reason })}</div><span class="mini-n">${e.n}</span></button>`).join('')}</div>
      <div class="egg-legend">${Object.entries(counts).filter(([, v]) => v > 0).map(([k, v]) => `<span><i style="--c:${EGG_STATES[k].color}"></i>${v} ${k === 'unknown' ? 'en curso' : EGG_STATES[k].short.toLowerCase() + (v > 1 ? 's' : '')}</span>`).join('')}</div>
    </div>
  </div>`;

  // Interacciones
  const stage = el.querySelector('#hero-egg');
  stage.addEventListener('click', () => { stage.classList.remove('knock'); void stage.offsetWidth; stage.classList.add('knock'); });
  if (!showChick) mountEgg(stage.querySelector('.egg-rock'), { day: Math.max(d, 0), breed: 'sedosa', lamp: true });
  bindSpins(el);
  el.querySelector('#open-3d').addEventListener('click', () => open3D(clamp(d, 0, 21), 'sedosa'));
  el.querySelector('.next')?.addEventListener('click', e => openDay(keyOf(dateOfDay(+e.currentTarget.dataset.day))));
  el.querySelector('[data-go="huevos"]').addEventListener('click', () => go('huevos'));
  el.querySelectorAll('.mini-wrap').forEach(b => b.addEventListener('click', () => openEgg(b.dataset.id)));
  el.querySelector('#hide-install')?.addEventListener('click', e => {
    S.hideInstall = true; save();
    const card = e.currentTarget.closest('.card');
    card.style.transition = 'opacity .35s, transform .35s'; card.style.opacity = 0; card.style.transform = 'scale(.96)';
    setTimeout(() => card.remove(), 350);
  });
  el.querySelector('#dev-prev').addEventListener('click', () => { if (devDay > 0) { devDay--; renderDev(-1); } });
  el.querySelector('#dev-next').addEventListener('click', () => { if (devDay < 21) { devDay++; renderDev(1); } });
  swipe(el.querySelector('#dev-box'), dir => { const nd = clamp(devDay + dir, 0, 21); if (nd !== devDay) { devDay = nd; renderDev(dir); } });
  renderDev(0);
  if (d >= 0 && d <= 23) renderTasks(el.querySelector('#tasks-card'), keyOf(today()));
  renderReadings();
}

function renderDev(dir) {
  const box = document.getElementById('dev-box');
  if (!box) return;
  const e = EMBRYO[devDay];
  const d = todayIdx();
  const rel = devDay === d ? 'Hoy' : devDay === d + 1 ? 'Mañana' : devDay === d - 1 ? 'Ayer' : cap(fmtShort.format(dateOfDay(devDay)).replace(/\./g, ''));
  box.innerHTML = `<div class="dev-body ${dir ? 'dev-swap' : ''}" style="--dx:${dir * 18}px">
      <div class="dev-mini">${eggSVG({ kind: 'big', day: devDay, breed: 'sedosa', state: 'alive' })}</div>
      <div>
        <div class="dev-day">Día ${devDay} · ${rel}</div>
        <div class="dev-t">${e.t}</div>
        <p class="dev-d">${e.d}</p>
      </div>
    </div>
    <div class="watch2">${['sedosa', 'ponedora'].map(b => `<div class="w-${b}"><b>${b === 'sedosa' ? 'Sedosas' : 'Ponedoras'}</b><p>${breedWatch(b, devDay)}</p></div>`).join('')}</div>`;
  document.getElementById('dev-prev').disabled = devDay <= 0;
  document.getElementById('dev-next').disabled = devDay >= 21;
}

/* Gesto de deslizar horizontal */
function swipe(el, cb) {
  let x0 = null, y0 = null;
  el.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  el.addEventListener('touchend', e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) cb(dx < 0 ? 1 : -1);
    x0 = null;
  }, { passive: true });
}

/* ============ Tareas ============ */
function renderTasks(box, key, onChange) {
  const d = dayIndex(fromKey(key));
  const list = tasksForDay(d, S.autoTurn);
  const done = S.tasks[key] || {};
  const n = list.filter(t => done[t.id]).length;
  const C = 2 * Math.PI * 18;
  const isToday = key === keyOf(today());
  box.innerHTML = `<div class="card-head">
      <div><div class="card-kicker">${isToday ? 'Tareas de hoy' : 'Tareas del día'}</div><div class="card-title" style="margin-top:2px">${n === list.length && n ? '¡Todo hecho!' : `${n} de ${list.length} hechas`}</div></div>
      <div class="ring"><svg viewBox="0 0 44 44"><circle class="bg" cx="22" cy="22" r="18"/><circle class="fg" cx="22" cy="22" r="18" stroke-dasharray="${C}" stroke-dashoffset="${C}"/></svg><span>${list.length ? Math.round(n / list.length * 100) : 0}%</span></div>
    </div>
    <div class="tasks">${list.map(t => `<button class="task ${done[t.id] ? 'done' : ''}" data-id="${t.id}">
        <span class="check"><svg viewBox="0 0 24 24">${ICONS.check}</svg></span>
        <span class="task-text"><span class="task-label">${t.label}</span><br><span class="task-hint">${t.hint}</span></span>
      </button>`).join('')}</div>`;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const fg = box.querySelector('.fg');
    if (fg) fg.style.strokeDashoffset = list.length ? C * (1 - n / list.length) : C;
  }));
  box.querySelectorAll('.task').forEach(b => b.addEventListener('click', () => {
    const id = b.dataset.id;
    S.tasks[key] = S.tasks[key] || {};
    S.tasks[key][id] = !S.tasks[key][id];
    if (!S.tasks[key][id]) delete S.tasks[key][id];
    save();
    b.classList.toggle('done');
    const nn = list.filter(t => S.tasks[key][t.id]).length;
    box.querySelector('.card-title').textContent = nn === list.length ? '¡Todo hecho!' : `${nn} de ${list.length} hechas`;
    box.querySelector('.ring span').textContent = Math.round(nn / list.length * 100) + '%';
    box.querySelector('.fg').style.strokeDashoffset = C * (1 - nn / list.length);
    if (nn === list.length && S.tasks[key][id]) { feathers(40); toast('¡Todo listo por hoy!'); }
    onChange && onChange();
  }));
}

/* ============ Lecturas ============ */
const tempRange = d => d >= 18 ? RANGES.temp.lockIdeal : RANGES.temp.ideal;
const humRange = d => d >= 18 ? RANGES.hum.lock : RANGES.hum.dev;
let draft = null;

function evalTemp(v, d) {
  const [a, b] = tempRange(d);
  if (v >= a && v <= b) return ['ok', 'Perfecta'];
  if (v > 38.3 || v < 36.8) return ['bad', v > b ? 'Demasiado alta' : 'Demasiado baja'];
  return ['warn', v > b ? 'Un poco alta' : 'Un poco baja'];
}
function evalHum(v, d) {
  const [a, b] = humRange(d);
  if (v >= a && v <= b) return ['ok', 'Correcta'];
  if (v > b + 12 || v < a - 12) return ['bad', v > b ? 'Demasiado alta' : 'Demasiado baja'];
  return ['warn', v > b ? 'Algo alta' : 'Algo baja'];
}

function renderReadings() {
  const box = document.getElementById('read-card');
  if (!box) return;
  const d = clamp(todayIdx(), 0, 23);
  const last = S.logs[S.logs.length - 1];
  if (!draft) draft = { temp: last ? last.temp : 37.6, hum: last ? last.hum : (d >= 18 ? 70 : 50) };
  const tr = tempRange(d), hr = humRange(d);
  const T = RANGES.temp, H = RANGES.hum;
  const pct = (v, a, b) => clamp((v - a) / (b - a) * 100, 0, 100);
  const todays = S.logs.filter(l => keyOf(new Date(l.ts)) === keyOf(today()));

  box.innerHTML = `<div class="card-head">
      <div><div class="card-kicker">Registro</div><div class="card-title" style="margin-top:2px">Temperatura y humedad</div></div>
    </div>
    <div class="readings">
      <div class="reading">
        <div class="reading-label">Temperatura</div>
        <div class="reading-val" id="rv-temp">${num1(draft.temp)}<small>°C</small></div>
        <div class="stepper"><button data-k="temp" data-s="-0.1" aria-label="Bajar temperatura">−</button><button data-k="temp" data-s="0.1" aria-label="Subir temperatura">+</button></div>
        <div class="gauge"><div class="band" style="left:${pct(tr[0], T.scaleMin, T.scaleMax)}%;right:${100 - pct(tr[1], T.scaleMin, T.scaleMax)}%"></div><div class="mark" id="gm-temp"></div></div>
        <div class="reading-state" id="rs-temp"></div>
      </div>
      <div class="reading">
        <div class="reading-label">Humedad</div>
        <div class="reading-val" id="rv-hum">${draft.hum}<small>%</small></div>
        <div class="stepper"><button data-k="hum" data-s="-1" aria-label="Bajar humedad">−</button><button data-k="hum" data-s="1" aria-label="Subir humedad">+</button></div>
        <div class="gauge"><div class="band" style="left:${pct(hr[0], H.scaleMin, H.scaleMax)}%;right:${100 - pct(hr[1], H.scaleMin, H.scaleMax)}%"></div><div class="mark" id="gm-hum"></div></div>
        <div class="reading-state" id="rs-hum"></div>
      </div>
    </div>
    <div style="margin-top:12px"><button class="btn" id="save-read">${icon('check')}Guardar lectura</button></div>
    ${todays.length ? `<div class="log-list">${todays.slice().reverse().map(l => `<div class="log-item"><span class="muted">${fmtTime.format(new Date(l.ts))}</span><span>${num1(l.temp)} °C · ${l.hum} %</span><button class="del" data-ts="${l.ts}" aria-label="Borrar">×</button></div>`).join('')}</div>` : ''}
    <div class="card-head" style="margin:18px 0 4px">
      <div class="card-kicker">Evolución</div>
      <div class="chart-tabs"><button data-m="temp" class="${chartMode === 'temp' ? 'on' : ''}">°C</button><button data-m="hum" class="${chartMode === 'hum' ? 'on' : ''}">%</button></div>
    </div>
    <div class="chart" id="chart"></div>`;

  const update = () => {
    const [ct, lt] = evalTemp(draft.temp, d), [ch, lh] = evalHum(draft.hum, d);
    box.querySelector('#rv-temp').innerHTML = `${num1(draft.temp)}<small>°C</small>`;
    box.querySelector('#rv-hum').innerHTML = `${draft.hum}<small>%</small>`;
    const gt = box.querySelector('#gm-temp'), gh = box.querySelector('#gm-hum');
    gt.style.left = pct(draft.temp, T.scaleMin, T.scaleMax) + '%'; gt.className = 'mark ' + ct;
    gh.style.left = pct(draft.hum, H.scaleMin, H.scaleMax) + '%'; gh.className = 'mark ' + ch;
    const st = box.querySelector('#rs-temp'), sh = box.querySelector('#rs-hum');
    st.textContent = lt; st.className = 'reading-state ' + ct;
    sh.textContent = lh; sh.className = 'reading-state ' + ch;
  };
  update();

  // Pulsación mantenida para cambiar rápido
  box.querySelectorAll('.stepper button').forEach(b => {
    let t = null, iv = null;
    const step = () => {
      const k = b.dataset.k, s = +b.dataset.s;
      draft[k] = k === 'temp' ? Math.round(clamp(draft.temp + s, 34, 41) * 10) / 10 : clamp(draft.hum + s, 10, 99);
      update();
    };
    const stop = () => { clearTimeout(t); clearInterval(iv); };
    b.addEventListener('pointerdown', () => { step(); t = setTimeout(() => { iv = setInterval(step, 70); }, 380); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, stop));
  });
  box.querySelector('#save-read').addEventListener('click', () => {
    S.logs.push({ ts: Date.now(),temp: draft.temp, hum: draft.hum });
    save();
    const [ct] = evalTemp(draft.temp, d), [ch] = evalHum(draft.hum, d);
    toast(ct === 'ok' && ch === 'ok' ? 'Lectura guardada · todo en orden' : 'Lectura guardada · revisa los valores');
    renderReadings();
  });
  box.querySelectorAll('.del').forEach(b => b.addEventListener('click', () => {
    S.logs = S.logs.filter(l => l.ts !== +b.dataset.ts); save(); renderReadings();
  }));
  box.querySelectorAll('.chart-tabs button').forEach(b => b.addEventListener('click', () => {
    chartMode = b.dataset.m;
    box.querySelectorAll('.chart-tabs button').forEach(x => x.classList.toggle('on', x === b));
    drawChart();
  }));
  drawChart();
}

function drawChart() {
  const box = document.getElementById('chart');
  if (!box) return;
  const isT = chartMode === 'temp';
  const W = 320, H = 130, L = 30, R = 8, Tp = 8, B = 20;
  const ymin = isT ? 36.8 : 30, ymax = isT ? 38.4 : 85;
  const x = dd => L + (dd / 21) * (W - L - R);
  const y = v => Tp + (1 - (clamp(v, ymin, ymax) - ymin) / (ymax - ymin)) * (H - Tp - B);
  const s0 = start().getTime() - 12 * 3600e3;
  const pts = S.logs.map(l => ({ dd: (l.ts - s0) / DAY, v: isT ? l.temp : l.hum })).filter(p => p.dd >= 0 && p.dd <= 24).sort((a, b) => a.dd - b.dd);
  const r1 = isT ? RANGES.temp.ideal : RANGES.hum.dev, r2 = isT ? RANGES.temp.lockIdeal : RANGES.hum.lock;
  const yt = isT ? [37, 37.5, 38] : [40, 55, 70];
  let svg = `<svg viewBox="0 0 ${W} ${H}">
    <rect class="band" x="${x(0)}" y="${y(r1[1])}" width="${x(18) - x(0)}" height="${y(r1[0]) - y(r1[1])}" rx="3"/>
    <rect class="band" x="${x(18)}" y="${y(r2[1])}" width="${x(21) - x(18)}" height="${y(r2[0]) - y(r2[1])}" rx="3" style="fill:color-mix(in srgb, var(--slate) 18%, transparent)"/>
    ${yt.map(v => `<line class="axis" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke-dasharray="2 4"/><text class="lbl" x="${L - 6}" y="${y(v) + 3}" text-anchor="end">${isT ? num1(v) : v}</text>`).join('')}
    ${[0, 7, 14, 18, 21].map(dd => `<text class="lbl" x="${x(dd)}" y="${H - 4}" text-anchor="middle">D${dd}</text>`).join('')}`;
  const td = todayIdx();
  if (td >= 0 && td <= 21) svg += `<line x1="${x(td + .5)}" x2="${x(td + .5)}" y1="${Tp}" y2="${H - B}" stroke="var(--clay)" stroke-width="1" stroke-dasharray="3 3" opacity=".7"/>`;
  if (pts.length) {
    const col = isT ? 'var(--clay)' : 'var(--slate)';
    if (pts.length > 1) svg += `<polyline class="line" stroke="${col}" points="${pts.map(p => `${x(p.dd).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ')}"/>`;
    svg += pts.map((p, i) => `<circle class="pt" style="--i:${i}" cx="${x(p.dd).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="3.2" fill="var(--card)" stroke="${col}" stroke-width="2"/>`).join('');
  }
  svg += '</svg>';
  box.innerHTML = svg + (pts.length ? '' : '<p class="empty">Guarda tu primera lectura y aquí verás cómo evoluciona. La franja de color es el rango ideal.</p>');
}

/* ============ CALENDARIO ============ */
function renderCal() {
  const el = document.getElementById('view-cal');
  const d = todayIdx();
  const total = 22;
  const needle = d >= 0 && d <= 21 ? `<div class="timeline-needle" style="left:${((d + .5) / total * 100).toFixed(2)}%" data-label="Hoy · D${d}"></div>` : '';

  // Meses que cubre la incubación (del día 0 al 24)
  const months = [];
  for (let i = 0; i <= 24; i++) {
    const dt = dateOfDay(i);
    const mk = dt.getFullYear() * 12 + dt.getMonth();
    if (!months.includes(mk)) months.push(mk);
  }
  let ci = 0;
  const monthHTML = months.map(mk => {
    const y = Math.floor(mk / 12), m = mk % 12;
    const first = new Date(y, m, 1, 12);
    const days = new Date(y, m + 1, 0).getDate();
    const lead = (first.getDay() + 6) % 7;
    let cells = '';
    for (let i = 0; i < lead; i++) cells += '<div class="cell empty-cell"></div>';
    for (let day = 1; day <= days; day++) {
      const dt = new Date(y, m, day, 12);
      const k = keyOf(dt);
      const di = dayIndex(dt);
      const inRange = di >= 0 && di <= 23;
      const ms = MILESTONES.find(x => x.day === di);
      const cls = ['cell', inRange ? 'in' : '', di < d ? 'past' : '', di === d ? 'today' : ''];
      const tasks = inRange ? tasksForDay(di, S.autoTurn) : [];
      const doneN = tasks.filter(t => (S.tasks[k] || {})[t.id]).length;
      const hasLog = S.logs.some(l => keyOf(new Date(l.ts)) === k) || S.notes[k] || doneN > 0;
      if (tasks.length && doneN === tasks.length) cls.push('complete');
      cells += `<button class="${cls.join(' ')}" ${inRange ? `data-key="${k}"` : 'disabled'} style="--c:${phaseColor(di)};--i:${ci++}">
        <span class="d">${day}</span>
        ${inRange ? `<span class="inc">D${di}</span>` : ''}
        ${ms ? `<span class="ico">${icon(ms.icon)}</span>` : ''}
        ${inRange && hasLog ? '<span class="logdot"></span>' : ''}
      </button>`;
    }
    const inMonth = Array.from({ length: days }, (_, i) => dayIndex(new Date(y, m, i + 1, 12))).filter(x => x >= 0 && x <= 21).length;
    return `<div class="card month">
      <div class="month-name">${cap(first.toLocaleDateString('es-ES', { month: 'long' }))} ${y}<small>${inMonth} días de incubación</small></div>
      <div class="wk"><span>L</span><span>M</span><span>X</span><span>J</span><span>V</span><span>S</span><span>D</span></div>
      <div class="grid">${cells}</div>
    </div>`;
  }).join('');

  const nextM = MILESTONES.find(m => m.day >= d);
  const mlist = MILESTONES.map(m => {
    const dt = dateOfDay(m.day);
    const diff = m.day - d;
    const when = diff === 0 ? 'Hoy' : diff === 1 ? 'Mañana' : diff > 0 ? `En ${diff} días` : diff === -1 ? 'Ayer' : `Hace ${-diff} días`;
    return `<button class="mitem ${diff < 0 ? 'past' : ''} ${m === nextM ? 'next' : ''}" data-key="${keyOf(dt)}">
      <div class="mdate"><b>${dt.getDate()}</b><span>${fmtDM.format(dt).split(' ')[1].replace('.', '')}</span></div>
      <div><div class="mt">${m.title}</div><div class="ms">Día ${m.day} · ${when}</div></div>
    </button>`;
  }).join('');

  el.innerHTML = `<div class="stagger">
    <div class="card" style="--i:0">
      <div class="card-head"><div class="card-title">Las tres fases</div><span class="muted small">${dm(start())} – ${dm(dateOfDay(21))}</span></div>
      <div class="timeline" style="margin-top:28px">
        <div class="timeline-track"><span style="flex:18;background:var(--sage)"></span><span style="flex:3;background:var(--slate)"></span><span style="flex:1;background:var(--hatch)"></span></div>
        ${needle}
      </div>
      <div class="legend">
        <span><i style="--c:var(--sage)"></i>Desarrollo · días 0–17</span>
        <span><i style="--c:var(--slate)"></i>Bloqueo · 18–20</span>
        <span><i style="--c:var(--hatch)"></i>Eclosión · 21</span>
        <span>${icon('candle')}Hitos</span>
      </div>
    </div>
    <div style="--i:1">${monthHTML}</div>
    <div class="card" style="--i:2">
      <div class="card-head"><div class="card-title">Hitos</div></div>
      <div class="mlist">${mlist}</div>
    </div>
    <div class="card" style="--i:3">
      <div class="card-kicker" style="margin-bottom:4px">Avisos en el iPhone</div>
      <p class="small muted" style="margin-bottom:14px">Añade los hitos al Calendario del iPhone con un aviso la tarde anterior${S.autoTurn ? ', incluido el día 18, cuando hay que retirar el volteo automático.' : '. Si giras los huevos a mano, también puedes añadir recordatorios de volteo a las 8:00, 15:00 y 22:00 hasta el día 17.'}</p>
      ${S.autoTurn ? `<button class="btn soft" id="ics-ms">${icon('cal')}Añadir hitos al Calendario</button>` : `<div class="btn-row">
        <button class="btn soft" id="ics-ms">${icon('cal')}Hitos</button>
        <button class="btn soft" id="ics-all">${icon('rotate')}+ Volteos</button>
      </div>`}
    </div>
  </div>`;

  el.querySelectorAll('[data-key]').forEach(b => b.addEventListener('click', () => openDay(b.dataset.key)));
  el.querySelector('#ics-ms').addEventListener('click', () => downloadICS(false));
  el.querySelector('#ics-all')?.addEventListener('click', () => downloadICS(true));
}

function downloadICS(withTurns) {
  const isDefault = S.start === DEFAULT_START;
  if (isDefault) { location.href = withTurns ? 'ics/incubacion-volteos.ics' : 'ics/incubacion-hitos.ics'; return; }
  const txt = buildICS(S.start, withTurns);
  location.href = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(txt);
}

/* Ficha de un día */
function openDay(key) {
  const dt = fromKey(key);
  const d = dayIndex(dt);
  const ph = phaseOf(d);
  const ms = MILESTONES.find(m => m.day === d);
  const e = EMBRYO[clamp(d, 0, 21)];
  const logs = S.logs.filter(l => keyOf(new Date(l.ts)) === key);
  openSheet(`
    <h2>${cap(fmtLong.format(dt))}</h2>
    <p class="sh-sub">Día ${d} de incubación · <span style="color:${ph ? ph.color : 'inherit'};font-weight:600">${ph ? ph.name : ''}</span>${d === dayIndex(today()) ? ' · Hoy' : ''}</p>
    ${ms ? `<div class="card next" style="margin-top:16px"><div class="next-icon">${icon(ms.icon)}</div><div class="next-body"><div class="card-kicker">Hito</div><div class="next-title">${ms.title}</div></div></div>` : ''}
    <div class="sheet-section">
      <span class="card-kicker">Dentro del huevo</span>
      <div class="dev-body"><div class="dev-mini">${eggSVG({ kind: 'big', day: d, breed: 'sedosa', state: 'alive' })}</div>
      <div><div class="dev-t">${e.t}</div><p class="dev-d">${e.d}</p></div></div>
    </div>
    <div class="sheet-section"><div class="card" id="day-tasks"></div></div>
    <div class="sheet-section">
      <span class="card-kicker">Lecturas</span>
      ${logs.length ? logs.map(l => `<div class="log-item"><span class="muted">${fmtTime.format(new Date(l.ts))}</span><span>${num1(l.temp)} °C · ${l.hum} %</span></div>`).join('') : '<p class="small muted">Sin lecturas este día. Se guardan desde la pantalla Hoy.</p>'}
    </div>
    <label class="field"><span>Notas del día</span><textarea class="input" id="day-note" placeholder="Cómo ha ido, cambios, observaciones…">${esc(S.notes[key] || '')}</textarea></label>
  `, () => { if (current === 'cal') renderCal(); if (current === 'hoy') renderHoy(); });
  renderTasks(document.getElementById('day-tasks'), key);
  document.getElementById('day-note').addEventListener('input', ev => {
    const v = ev.target.value.trim();
    if (v) S.notes[key] = ev.target.value; else delete S.notes[key];
    save();
  });
}

/* ============ HUEVOS ============ */
let eggFilter = 'all';

function countStates() {
  const c = {};
  Object.keys(EGG_STATES).forEach(k => c[k] = 0);
  S.eggs.forEach(e => c[eggStatus(e)]++);
  return c;
}

/* Añade una anotación al diario del huevo. */
function addLog(e, type, text) {
  e.log = e.log || [];
  e.log.push({ ts: Date.now(), type, text: text || '' });
}

function eggCard(e, i) {
  const st = eggStatus(e);
  const chip = e.discarded ? (DISCARD_REASONS[e.discarded.reason] || DISCARD_REASONS.other).label : EGG_STATES[st].short;
  const notes = (e.log || []).filter(l => !LOG_TYPES[l.type] || !LOG_TYPES[l.type].auto).length;
  return `<button class="egg-card ${e.discarded ? 'dim' : ''}" data-id="${e.id}" data-breed="${e.breed}" style="--i:${i};--c:${EGG_STATES[st].color}">
      ${notes ? `<span class="egg-notes" aria-label="${notes} anotaciones">${notes}</span>` : ''}
      <div class="egg-svg"><div class="${e.discarded ? '' : 'egg-wobble'}" style="--i:${i}">${eggSVG({ kind: 'card', breed: e.breed, state: st, reason: e.discarded && e.discarded.reason, number: e.n })}</div></div>
      <div class="en">${esc(eggName(e))}</div>
      <div class="eb">${breedLabel(e)}</div>
      <div class="es">${chip}</div>
    </button>`;
}

function renderHuevos() {
  const el = document.getElementById('view-huevos');
  const c = countStates();
  const going = c.unknown + c.alive + c.doubtful + c.pipped;
  const eggs = sortedEggs();
  const active = eggs.filter(e => !e.discarded);
  const gone = eggs.filter(e => e.discarded);
  const d = todayIdx();
  el.innerHTML = `<div class="stagger">
    <div class="card" style="--i:0">
      <div class="stats">
        <div class="stat"><b data-count="${S.eggs.length}">0</b><span>Total</span></div>
        <div class="stat" style="--c:var(--sage)"><b data-count="${going}">0</b><span>En marcha</span></div>
        <div class="stat" style="--c:var(--rose)"><b data-count="${gone.length}">0</b><span>Descartados</span></div>
        <div class="stat" style="--c:var(--hatch)"><b data-count="${c.hatched}">0</b><span>Nacidos</span></div>
      </div>
      <p class="small muted" style="margin-top:12px">Sedosas: n.º ${eggs.filter(e => e.breed === 'sedosa').map(e => e.n).join(', ')} · Ponedoras: n.º ${eggs.filter(e => e.breed === 'ponedora').map(e => e.n).join(', ')}</p>
    </div>
    ${candleCard(active, d)}
    <div class="seg" style="--i:1" id="seg">
      <span class="seg-pill"></span>
      <button data-f="all">Todos</button><button data-f="sedosa">Sedosas</button><button data-f="ponedora">Ponedoras</button>
    </div>
    <div style="--i:2">
      <div class="eggs" id="egg-grid">${active.map(eggCard).join('') || '<p class="empty">No queda ningún huevo en la puesta.</p>'}</div>
      ${gone.length ? `<div class="section-label">Descartados de la puesta</div><div class="eggs">${gone.map((e, i) => eggCard(e, i + active.length)).join('')}</div>` : ''}
    </div>
    <div class="card" style="--i:3;margin-top:14px">
      <p class="small muted">Toca un huevo para abrir su ficha: su estado, las ovoscopias y un diario donde apuntar lo que veas. Si uno no está incubado, se rompe o explota, desde ahí puedes descartarlo de la puesta.${d < 7 ? ` La primera ovoscopia será el <b>${fmtLong.format(dateOfDay(7))}</b>.` : ''}</p>
      <button class="link-btn" id="add-egg" style="margin-top:8px">+ Añadir huevo</button>
    </div>
  </div>`;

  // Contadores animados
  el.querySelectorAll('[data-count]').forEach(b => {
    const to = +b.dataset.count, t0 = performance.now();
    const tick = t => { const p = clamp((t - t0) / 900, 0, 1); b.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });

  const seg = el.querySelector('#seg');
  const setSeg = (f, anim) => {
    eggFilter = f;
    const btn = seg.querySelector(`[data-f="${f}"]`);
    const pill = seg.querySelector('.seg-pill');
    if (!anim) pill.style.transition = 'none';
    pill.style.left = btn.offsetLeft + 'px'; pill.style.width = btn.offsetWidth + 'px';
    if (!anim) { void pill.offsetWidth; pill.style.transition = ''; }
    seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === btn));
    el.querySelectorAll('.egg-card').forEach(card => {
      const show = f === 'all' || card.dataset.breed === f;
      card.classList.toggle('hide', !show);
      if (show && anim) { card.style.animation = 'none'; void card.offsetWidth; card.style.animation = ''; }
    });
  };
  seg.querySelectorAll('button').forEach(b => b.addEventListener('click', () => setSeg(b.dataset.f, true)));
  requestAnimationFrame(() => setSeg(eggFilter, false));

  el.querySelectorAll('.egg-card').forEach(b => b.addEventListener('click', () => openEgg(b.dataset.id)));
  el.querySelector('#add-egg').addEventListener('click', () => {
    const n = Math.max(0, ...S.eggs.map(e => e.n)) + 1;
    const egg = newEgg(n);
    egg.id = 'e' + Date.now();
    S.eggs.push(egg); save(); renderHuevos(); openEgg(egg.id);
  });
}

function openEgg(id) {
  const e = S.eggs.find(x => x.id === id);
  if (!e) return;
  e.log = e.log || [];
  const d = todayIdx();
  const ui = { logType: 'obs', discardOpen: false, reason: null };

  const logItem = l => {
    const t = LOG_TYPES[l.type] || LOG_TYPES.obs;
    const dt = new Date(l.ts);
    const di = dayIndex(dt);
    return `<div class="log-entry ${t.auto ? 'auto' : ''} t-${l.type}">
      <span class="le-dot">${icon(t.icon)}</span>
      <div class="le-body">
        <div class="le-head"><b>${t.label}</b><span>${cap(fmtShort.format(dt).replace(/\./g, ''))} · ${fmtTime.format(dt)}${di >= 0 ? ` · día ${di}` : ''}</span></div>
        ${l.text ? `<p>${esc(l.text)}</p>` : ''}
      </div>
      <button class="le-del" data-ts="${l.ts}" aria-label="Borrar anotación">×</button>
    </div>`;
  };

  const suggest = () => {
    const lastCd = lastCandle(e);
    const v = lastCd && e.candles[lastCd];
    if (e.discarded || !(v === 'clear' || v === 'stopped')) return '';
    if (v === 'clear' && lastCd === 7 && e.breed === 'ponedora') return `<div class="suggest wait">
      <p><b>No lo descartes todavía.</b> Con cáscara marrón es fácil no ver nada el día 7. Repítelo el día 10 (${dm(dateOfDay(10))}) y decide entonces.</p>
    </div>`;
    return `<div class="suggest">
      <p>La ovoscopia del día ${lastCd} indica <b>${v === 'clear' ? 'que no está incubado' : 'que el embrión se ha detenido'}</b>. ¿Lo descartas de la puesta?</p>
      <button class="btn clay" data-quick-discard="${v}">${icon('x')}Descartar huevo ${e.n}</button>
    </div>`;
  };

  const draw = () => {
    const st = eggStatus(e);
    const reason = e.discarded && (DISCARD_REASONS[e.discarded.reason] || DISCARD_REASONS.other);
    const log = e.log.slice().sort((a, b) => b.ts - a.ts);
    return `
    <div class="sheet-egg">
      <div class="big">${eggSVG({ kind: 'big', day: clamp(d, 0, 20), breed: e.breed, state: st, reason: e.discarded && e.discarded.reason })}</div>
      <div style="min-width:0">
        <div class="egg-numtag">N.º ${e.n}</div>
        <h2>${esc(eggName(e))}</h2>
        <p class="sh-sub">${breedLabel(e)} · <span style="color:${EGG_STATES[st].color};font-weight:700">${e.discarded ? 'Descartado' : EGG_STATES[st].label}</span></p>
        ${e.state === 'hatched' && e.hatchedAt && !e.discarded ? `<p class="sh-sub" style="color:var(--hatch);font-weight:600">Nació el ${fmtLong.format(new Date(e.hatchedAt))} a las ${fmtTime.format(new Date(e.hatchedAt))}</p>` : ''}
      </div>
    </div>

    ${e.discarded ? `<div class="discard-banner">
        <div class="db-head">${icon('x')}<div><b>Descartado de la puesta</b><span>${reason.label} · ${cap(fmtLong.format(new Date(e.discarded.ts)))}${dayIndex(new Date(e.discarded.ts)) >= 0 ? ` (día ${dayIndex(new Date(e.discarded.ts))})` : ''}</span></div></div>
        ${e.discarded.note ? `<p>${esc(e.discarded.note)}</p>` : ''}
        <button class="btn soft" id="egg-restore">${icon('rotate')}Volver a la puesta</button>
      </div>` : `
    <div class="field"><span>Estado</span><div class="chips" id="egg-state">
      ${ACTIVE_STATES.map(k => `<button class="chip ${e.state === k ? 'on' : ''}" data-v="${k}" style="--c:${EGG_STATES[k].color}">${EGG_STATES[k].label}</button>`).join('')}
    </div></div>`}

    ${!e.discarded && d >= 0 ? `<div class="watch-one w-${e.breed}"><b>Qué vigilar ahora</b><p>${breedWatch(e.breed, d)}</p></div>` : ''}

    <div class="field"><span>Ovoscopias</span><div class="card" style="padding:4px 14px">
      ${CANDLE_PLAN.map(({ day: cd, name }) => `<div class="cand-row ${cd - d > 1 && !e.candles[cd] ? 'soon' : ''}"><b>Día ${cd} · ${name}<br><span class="muted" style="font-weight:500;font-size:12px">${candleWhen(e, cd, d)}</span></b><div class="chips" data-cd="${cd}">
        ${CANDLE_OPTS.map(o => `<button class="chip ${e.candles[cd] === o.v ? 'on' : ''}" data-v="${o.v}" style="--c:${o.color}" ${cd - d > 1 && !e.candles[cd] ? 'disabled' : ''}>${o.label}</button>`).join('')}
      </div></div>`).join('')}
    </div></div>
    ${suggest()}

    <div class="field"><span>Seguimiento</span>
      <div class="card log-add">
        <div class="chips" id="log-type">
          ${Object.entries(LOG_TYPES).filter(([, t]) => !t.auto).map(([k, t]) => `<button class="chip ${ui.logType === k ? 'on' : ''}" data-v="${k}">${t.label}</button>`).join('')}
        </div>
        <textarea class="input" id="log-text" rows="2" placeholder="${ui.logType === 'weight' ? 'Ej.: 41 g' : 'Qué has visto: venas, movimiento, una grieta, olor…'}"></textarea>
        <button class="btn" id="log-save">${icon('plus')}Añadir al seguimiento</button>
      </div>
      <div class="log-timeline">${log.length ? log.map(logItem).join('') : '<p class="small muted" style="padding:8px 2px">Aún no hay anotaciones. Lo que apuntes aquí, y los cambios de estado u ovoscopia, quedarán guardados con su fecha y día de incubación.</p>'}</div>
    </div>

    ${e.discarded ? '' : `<div class="field"><span>Descartar de la puesta</span>
      ${ui.discardOpen ? `<div class="card discard-panel">
        <p class="small muted" style="margin-bottom:10px">¿Por qué se retira el huevo ${e.n}?</p>
        <div class="chips" id="discard-reason">
          ${Object.entries(DISCARD_REASONS).map(([k, v]) => `<button class="chip ${ui.reason === k ? 'on' : ''}" data-v="${k}" style="--c:var(--rose)">${v.label}</button>`).join('')}
        </div>
        ${ui.reason && DISCARD_REASONS[ui.reason].hint ? `<p class="small" style="margin-top:10px;color:var(--ink-2)">${DISCARD_REASONS[ui.reason].hint}</p>` : ''}
        <textarea class="input" id="discard-note" rows="2" style="margin-top:10px" placeholder="Detalles (opcional)"></textarea>
        <div class="btn-row" style="margin-top:10px">
          <button class="btn soft" id="discard-cancel">Cancelar</button>
          <button class="btn danger-solid" id="discard-ok" ${ui.reason ? '' : 'disabled'}>Descartar</button>
        </div>
      </div>` : `<button class="btn danger" id="discard-open">${icon('x')}Descartar el huevo ${e.n}</button>`}
    </div>`}

    <div class="field"><span>Datos del huevo</span>
      <label class="field" style="margin-top:0"><input class="input" id="egg-name" value="${esc(e.name)}" placeholder="Nombre (opcional) · Huevo ${e.n}" maxlength="24" autocomplete="off"></label>
      <div class="chips" id="egg-breed" style="margin-top:10px">
        <button class="chip ${e.breed === 'sedosa' ? 'on' : ''}" data-v="sedosa">Sedosa de Japón</button>
        <button class="chip ${e.breed === 'ponedora' ? 'on' : ''}" data-v="ponedora">Ponedora</button>
      </div>
      <textarea class="input" id="egg-notes" style="margin-top:10px" placeholder="Notas generales: peso inicial, forma, color de la cáscara…">${esc(e.notes)}</textarea>
    </div>
    <button class="link-btn danger-link" id="egg-del" style="margin-top:18px">Eliminar de la lista (solo si se añadió por error)</button>`;
  };

  const bind = () => {
    const body = document.getElementById('sheet-body');
    const $ = q => body.querySelector(q);
    $('#egg-name').addEventListener('input', ev => { e.name = ev.target.value.trim(); body.querySelector('h2').textContent = eggName(e); save(); });
    $('#egg-notes').addEventListener('input', ev => { e.notes = ev.target.value; save(); });
    body.querySelectorAll('#egg-breed .chip').forEach(b => b.addEventListener('click', () => { e.breed = b.dataset.v; save(); redraw(); }));
    body.querySelectorAll('#egg-state .chip').forEach(b => b.addEventListener('click', () => setState(b.dataset.v)));
    body.querySelectorAll('[data-cd] .chip').forEach(b => b.addEventListener('click', () => {
      const cd = b.parentElement.dataset.cd;
      if (e.candles[cd] === b.dataset.v) delete e.candles[cd];
      else {
        e.candles[cd] = b.dataset.v;
        addLog(e, 'candle', `Día ${cd}: ${CANDLE_OPTS.find(o => o.v === b.dataset.v).label.toLowerCase()}`);
      }
      // El resultado de la ovoscopia más reciente marca el estado, salvo si ya picó o nació.
      if (!e.discarded && !['pipped', 'hatched'].includes(e.state)) {
        const lastCd = lastCandle(e);
        const v = lastCd && e.candles[lastCd];
        e.state = v === 'alive' || v === 'doubtful' ? v : (v ? 'doubtful' : 'unknown');
      }
      save(); redraw();
    }));
    body.querySelectorAll('#log-type .chip').forEach(b => b.addEventListener('click', () => {
      const txt = $('#log-text').value;
      ui.logType = b.dataset.v; redraw();
      document.querySelector('#sheet-body #log-text').value = txt;
    }));
    $('#log-save').addEventListener('click', () => {
      const text = $('#log-text').value.trim();
      if (!text && ui.logType === 'obs') { toast('Escribe qué has observado'); $('#log-text').focus(); return; }
      addLog(e, ui.logType, text);
      save(); redraw(); toast('Anotación guardada');
      if (ui.logType === 'smell' || ui.logType === 'damage') setTimeout(() => toast('Si huele mal o rezuma, conviene retirarlo'), 2600);
    });
    body.querySelectorAll('.le-del').forEach(b => b.addEventListener('click', () => {
      if (!confirm('¿Borrar esta anotación?')) return;
      e.log = e.log.filter(l => l.ts !== +b.dataset.ts); save(); redraw();
    }));
    body.querySelector('[data-quick-discard]')?.addEventListener('click', ev => {
      ui.discardOpen = true; ui.reason = ev.currentTarget.dataset.quickDiscard; redraw();
      document.querySelector('#sheet-body .discard-panel').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    $('#discard-open')?.addEventListener('click', () => { ui.discardOpen = true; redraw(); document.querySelector('#sheet-body .discard-panel').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
    $('#discard-cancel')?.addEventListener('click', () => { ui.discardOpen = false; ui.reason = null; redraw(); });
    body.querySelectorAll('#discard-reason .chip').forEach(b => b.addEventListener('click', () => {
      const note = $('#discard-note').value;
      ui.reason = b.dataset.v; redraw();
      document.querySelector('#sheet-body #discard-note').value = note;
    }));
    $('#discard-ok')?.addEventListener('click', () => {
      if (!ui.reason) return;
      const note = $('#discard-note').value.trim();
      e.discarded = { reason: ui.reason, ts: Date.now(), note };
      addLog(e, 'discard', DISCARD_REASONS[ui.reason].label + (note ? ` · ${note}` : ''));
      ui.discardOpen = false; ui.reason = null;
      save(); redraw();
      document.getElementById('sheet-body').scrollTop = 0;
      toast(`Huevo ${e.n} descartado de la puesta`);
    });
    $('#egg-restore')?.addEventListener('click', () => {
      e.discarded = null;
      addLog(e, 'restore', '');
      save(); redraw(); toast(`Huevo ${e.n} vuelve a la puesta`);
    });
    $('#egg-del').addEventListener('click', () => {
      if (!confirm(`¿Eliminar el huevo ${e.n} de la lista? Se borrará también su seguimiento. Si solo quieres retirarlo de la puesta, usa «Descartar».`)) return;
      S.eggs = S.eggs.filter(x => x !== e); save(); closeSheet();
    });
  };
  const redraw = () => {
    const body = document.getElementById('sheet-body');
    const st = body.scrollTop;
    body.innerHTML = draw(); bind(); body.scrollTop = st;
  };
  const setState = v => {
    const was = e.state;
    if (v === was) return;
    e.state = v;
    if (v === 'hatched') { e.hatchedAt = Date.now(); addLog(e, 'hatch', ''); feathers(90); toast(`¡Ha nacido el huevo ${e.n}!`); }
    else { delete e.hatchedAt; addLog(e, 'state', `${EGG_STATES[was].label} → ${EGG_STATES[v].label}`); }
    save(); redraw();
  };
  openSheet(draw(), () => { if (current === 'huevos') renderHuevos(); if (current === 'hoy') renderHoy(); });
  bind();
}

/* ============ GUÍA ============ */
function renderGuia() {
  const el = document.getElementById('view-guia');
  const d = clamp(todayIdx(), 0, 21);
  const ph = phaseOf(d);
  el.innerHTML = `<div class="stagger">
    <div class="card" style="--i:0">
      <div class="card-head"><div><div class="card-kicker">Ajustes para hoy</div><div class="card-title" style="margin-top:2px">Fase de ${ph.name.toLowerCase()}</div></div><span class="pill">Día ${d}</span></div>
      <div class="today-params">
        <div class="tp">${icon('thermo')}<b>${ph.temp}</b><span>Temperatura</span></div>
        <div class="tp">${icon('drop')}<b>${ph.hum}</b><span>Humedad</span></div>
        <div class="tp">${icon('rotate')}<b>${S.autoTurn && d <= 17 ? 'Automático' : ph.turn.split(',')[0]}</b><span>Volteo</span></div>
      </div>
    </div>
    ${breedBlock()}
    <div class="section-label plain">Común a las dos razas</div>
    ${GUIDE.map((g, i) => `<div class="card acc" style="--i:${i + 1}" data-id="${g.id}">
      <button class="acc-head"><span class="acc-num">${i + 1}</span><span><span class="at">${g.title}</span><br><span class="as">${g.sub}</span></span>${icon('chev', 'chev')}</button>
      <div class="acc-body"><div class="acc-inner">${g.html}</div></div>
    </div>`).join('')}
    <p class="small muted" style="text-align:center;margin:18px 10px 0">Valores orientativos para incubadoras domésticas de aire forzado. Sigue también las indicaciones del fabricante de tu incubadora.</p>
    <details class="sources"><summary>Fuentes consultadas</summary>${SOURCES.map(([t, u]) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`).join('')}<p>No hay estudios que comparen a fondo la incubación de ambas razas: lo específico de la sedosa procede sobre todo de criadores.</p></details>
  </div>`;
  bindBreeds(el);
  bindAcc(el);
}

function bindAcc(el) {
  el.querySelectorAll('.acc').forEach(a => {
    const body = a.querySelector('.acc-body');
    a.querySelector('.acc-head').addEventListener('click', () => {
      const open = a.classList.toggle('open');
      if (open) {
        body.style.height = body.scrollHeight + 'px';
        body.addEventListener('transitionend', () => { if (a.classList.contains('open')) body.style.height = 'auto'; }, { once: true });
        setTimeout(() => a.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 250);
      } else {
        body.style.height = body.scrollHeight + 'px';
        void body.offsetHeight;
        body.style.height = '0px';
      }
    });
  });
}

/* ============ Ajustes ============ */
document.getElementById('btn-settings').addEventListener('click', openSettings);

function openSettings() {
  openSheet(`
    <h2>Ajustes</h2>
    <p class="sh-sub">Los datos se guardan en este iPhone.</p>
    <label class="field"><span>Nombre</span><input class="input" id="set-name" value="${esc(S.name)}" maxlength="20" autocomplete="off"></label>
    <label class="field"><span>Día de la puesta en la incubadora</span><input class="input" type="date" id="set-start" value="${S.start}"></label>
    <div class="field"><span>Incubadora</span>
      <div class="card" style="padding:2px 14px">
        <div class="toggle"><div><b style="font-weight:600">Volteo automático</b><br><span class="small muted">La incubadora gira sola los huevos hasta el día 17</span></div><button class="switch ${S.autoTurn ? 'on' : ''}" id="set-auto" aria-label="Volteo automático"></button></div>
      </div>
    </div>
    <div class="field"><span>Copia de seguridad</span>
      <p class="small muted" style="margin-bottom:10px">Sirve para pasar los datos a otro móvil o guardarlos por si acaso.</p>
      <div class="btn-row">
        <button class="btn soft" id="set-export">${icon('share')}Exportar</button>
        <label class="btn soft" style="cursor:pointer">${icon('plus')}Importar<input type="file" id="set-import" accept=".json,application/json" hidden></label>
      </div>
    </div>
    <div class="field"><span>Instalar como app</span>
      <p class="small muted">En Safari, pulsa <b>Compartir</b> ${icon('share').replace('<svg', '<svg style="display:inline;width:16px;height:16px;vertical-align:-3px;fill:none;stroke:currentColor;stroke-width:1.8"')} y luego <b>Añadir a pantalla de inicio</b>. Se abrirá a pantalla completa, como cualquier otra app, y funciona sin conexión.</p>
    </div>
    <div style="margin-top:24px"><button class="btn danger" id="set-reset">Borrar todos los datos</button></div>
  `, () => { applyTheme(); headerLabel(); go(current, { keepScroll: true }); });

  const body = document.getElementById('sheet-body');
  body.querySelector('#set-name').addEventListener('input', ev => { S.name = ev.target.value.trim() || 'Noelia'; save(); headerLabel(); });
  body.querySelector('#set-start').addEventListener('change', ev => { if (ev.target.value) { S.start = ev.target.value; devDay = null; save(); toast('Fecha de inicio actualizada'); } });
  body.querySelector('#set-auto').addEventListener('click', ev => { S.autoTurn = !S.autoTurn; ev.currentTarget.classList.toggle('on', S.autoTurn); save(); });
  body.querySelector('#set-export').addEventListener('click', exportData);
  body.querySelector('#set-import').addEventListener('change', importData);
  body.querySelector('#set-reset').addEventListener('click', () => {
    if (!confirm('¿Borrar todos los datos (huevos, lecturas, tareas y notas)? No se puede deshacer.')) return;
    localStorage.removeItem(STORE); S = load(); devDay = null; draft = null; closeSheet(); toast('Datos borrados');
  });
}

async function exportData() {
  const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
  const name = `incubadora-${keyOf(new Date())}.json`;
  const file = new File([blob], name, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Copia de la incubadora' }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function importData(ev) {
  const f = ev.target.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const s = JSON.parse(r.result);
      if (!s.eggs || !s.start) throw new Error('formato');
      S = Object.assign(load(), s); migrateEggs(S); save(); devDay = null; draft = null;
      closeSheet(); toast('Datos importados');
    } catch (e) { toast('Ese archivo no es una copia válida'); }
  };
  r.readAsText(f);
}

/* ============ Hoja inferior ============ */
let sheetClose = null;
const sheet = document.getElementById('sheet');
const backdrop = document.getElementById('backdrop');

function openSheet(html, onClose) {
  const body = document.getElementById('sheet-body');
  body.innerHTML = html;
  body.scrollTop = 0;
  sheetClose = onClose || null;
  sheet.style.transform = '';
  requestAnimationFrame(() => { sheet.classList.add('show'); backdrop.classList.add('show'); });
  document.body.style.overflow = 'hidden';
}
function closeSheet() {
  sheet.classList.remove('show'); backdrop.classList.remove('show');
  sheet.style.transform = '';
  document.body.style.overflow = '';
  document.activeElement && document.activeElement.blur && document.activeElement.blur();
  const cb = sheetClose; sheetClose = null;
  if (cb) setTimeout(cb, 120);
}
backdrop.addEventListener('click', closeSheet);
document.getElementById('sheet-close').addEventListener('click', closeSheet);

// Arrastrar hacia abajo para cerrar
(() => {
  let y0 = null, dy = 0, fromTop = false;
  sheet.addEventListener('touchstart', e => {
    const body = document.getElementById('sheet-body');
    fromTop = e.target.closest('.sheet-grip') || body.scrollTop <= 0;
    if (e.target.closest('input, textarea, .chips, .switch, .stage3d, .spin')) fromTop = false;
    y0 = fromTop ? e.touches[0].clientY : null; dy = 0;
  }, { passive: true });
  sheet.addEventListener('touchmove', e => {
    if (y0 === null) return;
    dy = e.touches[0].clientY - y0;
    if (dy > 0) { sheet.classList.add('dragging'); sheet.style.transform = `translate(-50%, ${dy}px)`; }
  }, { passive: true });
  sheet.addEventListener('touchend', () => {
    if (y0 === null) return;
    sheet.classList.remove('dragging');
    if (dy > 110) closeSheet(); else sheet.style.transform = '';
    y0 = null;
  });
})();

/* ============ Aviso flotante ============ */
let toastT;
function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2400);
}

/* ============ Plumas al celebrar ============ */
function feathers(n) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cv = document.getElementById('fx');
  const ctx = cv.getContext('2d');
  const dpr = devicePixelRatio || 1;
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; ctx.scale(dpr, dpr);
  const cols = ['#E9DCC4', '#C9A45C', '#B5765A', '#9AAE8C', '#F4EBDD', '#D9B48F'];
  const ps = Array.from({ length: n }, () => ({
    x: Math.random() * innerWidth, y: -20 - Math.random() * innerHeight * .5,
    vy: 1.2 + Math.random() * 1.8, a: Math.random() * 6.28, va: (Math.random() - .5) * .06,
    sw: 20 + Math.random() * 40, ph: Math.random() * 6.28, s: 6 + Math.random() * 9, c: cols[Math.floor(Math.random() * cols.length)]
  }));
  const t0 = performance.now();
  const frame = t => {
    const el = (t - t0) / 1000;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    let alive = false;
    ps.forEach(p => {
      p.y += p.vy; p.a += p.va;
      const x = p.x + Math.sin(el * 1.6 + p.ph) * p.sw * .5;
      if (p.y < innerHeight + 30) alive = true;
      ctx.save(); ctx.translate(x, p.y); ctx.rotate(p.a + Math.sin(el * 2 + p.ph) * .5);
      ctx.globalAlpha = clamp(1.4 - el / 4, 0, 1);
      ctx.fillStyle = p.c;
      ctx.beginPath(); ctx.ellipse(0, 0, p.s * .32, p.s, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(90,60,30,.25)'; ctx.lineWidth = .8;
      ctx.beginPath(); ctx.moveTo(0, -p.s); ctx.lineTo(0, p.s * 1.25); ctx.stroke();
      ctx.restore();
    });
    if (alive && el < 6) requestAnimationFrame(frame); else ctx.clearRect(0, 0, innerWidth, innerHeight);
  };
  requestAnimationFrame(frame);
}

/* ============ Ovoscopias: cuándo tocan y cuándo se hicieron ============ */
function candleWhen(e, cd, d) {
  const log = (e.log || []).filter(l => l.type === 'candle' && (l.text || '').startsWith(`Día ${cd}:`)).pop();
  if (e.candles[cd]) {
    if (!log) return `${dm(dateOfDay(cd))} · hecha`;
    const real = dayIndex(new Date(log.ts));
    return `Anotada el ${dm(new Date(log.ts))}${real !== cd ? ` (día ${real})` : ''}`;
  }
  const n = cd - d;
  if (n === 0) return `Toca hoy · ${dm(dateOfDay(cd))}`;
  if (n > 0) return `${dm(dateOfDay(cd))} · en ${n} ${n === 1 ? 'día' : 'días'}`;
  return `${dm(dateOfDay(cd))} · sin anotar`;
}

function candleCard(eggs, d) {
  const next = CANDLE_PLAN.find(c => c.day >= d);
  return `<div class="card" style="--i:1">
    <div class="card-head"><div><div class="card-kicker">Ovoscopias</div><div class="card-title" style="margin-top:2px">${next ? (next.day === d ? `Hoy toca: ${next.name.toLowerCase()}` : `Próxima: ${dm(dateOfDay(next.day))}`) : 'Terminadas'}</div></div></div>
    <div class="cplan">${CANDLE_PLAN.map(c => {
      // El repaso del día 10 solo incluye ponedoras y huevos que quedaron dudosos.
      const due = c.day === 10 ? eggs.filter(e => e.candles[10] || e.breed === 'ponedora' || ['clear', 'doubtful'].includes(e.candles[7])) : eggs;
      const n = due.filter(e => e.candles[c.day]).length;
      return `<div class="cp ${c.day < d ? 'past' : ''} ${next === c ? 'now' : ''}"><b>${c.day}</b><span>${c.name}</span><i style="--p:${due.length ? n / due.length : 0}"></i><small>${n} de ${due.length}</small></div>`;
    }).join('')}</div>
    ${next ? `<p class="small muted" style="margin-top:12px">${next.look}</p>` : ''}
  </div>`;
}

/* ============ Huevo 3D (si no se puede cargar, queda el dibujo) ============ */
let egg3dP = null;
const load3D = () => egg3dP || (egg3dP = import('./egg3d.js?v=6').catch(err => { egg3dP = null; throw err; }));
function mountEgg(box, opts) {
  return load3D().then(m => {
    if (!box.isConnected) return null;
    const egg = m.get('');
    egg.set({ ...opts, now: true });
    [...box.children].forEach(c => { c.style.display = 'none'; });
    box.classList.add('is3d');
    egg.mount(box);
    return egg;
  }).catch(() => null);
}
document.addEventListener('egg3d-lost', ev => {
  const box = ev.target.parentElement; ev.target.remove();
  if (box) { box.classList.remove('is3d'); [...box.children].forEach(c => { c.style.display = ''; }); }
});

function open3D(day, breed) {
  const ui = { day, breed, lamp: true };
  openSheet(`<h2>Dentro del huevo</h2>
    <p class="sh-sub">Arrastra el huevo para girarlo</p>
    <div class="stage3d" id="stage3d"><div class="fallback">${eggSVG({ kind: 'hero', day, breed })}</div></div>
    <div class="day3d"><button id="d3-prev" aria-label="Día anterior">${icon('left')}</button><input type="range" min="0" max="21" step="1" value="${day}" id="d3" aria-label="Día de incubación"><button id="d3-next" aria-label="Día siguiente">${icon('right')}</button></div>
    <div class="row3d">
      <div class="chips" id="b3"><button class="chip" data-v="sedosa">Sedosa</button><button class="chip" data-v="ponedora">Ponedora</button></div>
      <button class="chip" id="lamp3">${icon('bulb')}Linterna</button>
    </div>
    <div id="t3" aria-live="polite"></div>
    <p class="small muted" style="margin-top:14px">Recreación orientativa: al trasluz real se ve con mucho menos detalle.</p>`,
  () => { if (current === 'hoy') renderHoy(); });
  const $ = q => document.querySelector('#sheet-body ' + q);
  let egg = null;
  const paint = () => {
    const e = EMBRYO[ui.day];
    $('#d3').value = ui.day; $('#d3').style.setProperty('--p', ui.day / 21 * 100 + '%');
    $('#d3-prev').disabled = ui.day <= 0; $('#d3-next').disabled = ui.day >= 21;
    document.querySelectorAll('#b3 .chip').forEach(b => { b.classList.toggle('on', b.dataset.v === ui.breed); b.setAttribute('aria-pressed', b.dataset.v === ui.breed); });
    $('#lamp3').classList.toggle('on', ui.lamp); $('#lamp3').setAttribute('aria-pressed', ui.lamp);
    $('#t3').innerHTML = `<div class="dev-day">Día ${ui.day} · ${cap(fmtShort.format(dateOfDay(ui.day)).replace(/\./g, ''))}</div><div class="dev-t">${e.t}</div><p class="dev-d">${e.d}</p>
      <div class="watch-one w-${ui.breed}"><b>${ui.breed === 'sedosa' ? 'En las sedosas' : 'En las ponedoras'}</b><p>${breedWatch(ui.breed, ui.day)}</p></div>`;
    if (egg) egg.set(ui); else if (!$('.is3d')) $('.fallback').innerHTML = eggSVG({ kind: 'hero', day: ui.day, breed: ui.breed });
  };
  $('#d3').addEventListener('input', ev => { ui.day = +ev.target.value; paint(); });
  $('#d3-prev').addEventListener('click', () => { ui.day = clamp(ui.day - 1, 0, 21); paint(); });
  $('#d3-next').addEventListener('click', () => { ui.day = clamp(ui.day + 1, 0, 21); paint(); });
  document.querySelectorAll('#b3 .chip').forEach(b => b.addEventListener('click', () => { ui.breed = b.dataset.v; paint(); }));
  $('#lamp3').addEventListener('click', () => { ui.lamp = !ui.lamp; paint(); });
  paint();
  mountEgg($('#stage3d'), ui).then(g => { egg = g; });
}

/* ============ Pollitos renderizados: se giran con el dedo ============ */
const spinHTML = breed => `<div class="spin" data-breed="${breed}" role="img" aria-label="Pollito ${breed === 'sedosa' ? 'de sedosa' : 'de ponedora'}" style="background-image:url(img/pollito-${breed}.webp)"></div>`;
function bindSpins(root) {
  root.querySelectorAll('.spin').forEach(el => {
    let f = 0, x = null;
    const show = () => { const i = ((Math.round(f) % 24) + 24) % 24; el.style.backgroundPosition = `${(i % 6) * 20}% ${Math.floor(i / 6) / 3 * 100}%`; };
    el.addEventListener('pointerdown', e => { x = e.clientX; try { el.setPointerCapture(e.pointerId); } catch (_) { /* nada */ } });
    el.addEventListener('pointermove', e => { if (x === null) return; f += (e.clientX - x) / 11; x = e.clientX; show(); });
    ['pointerup', 'pointercancel'].forEach(ev => el.addEventListener(ev, () => { x = null; }));
    show();
    // Vuelta de presentación
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const t0 = performance.now();
      const turn = t => { if (!el.isConnected || x !== null) return; const p = clamp((t - t0 - 350) / 1500, 0, 1); f = 24 * (1 - Math.pow(1 - p, 3)); show(); if (p < 1) requestAnimationFrame(turn); };
      requestAnimationFrame(turn);
    }
  });
}

/* ============ Guía por raza ============ */
let guideBreed = 'sedosa';
function breedPanel(k) {
  const b = BREEDS[k];
  return `<div class="bp-top"><div class="bp-text"><div class="card-title">${b.name}</div><p class="bp-nums">Huevos ${b.nums}</p><p class="bp-lead">${b.lead}</p></div>${spinHTML(k)}</div>
    <div class="bfacts">${b.facts.map(([t, v, s]) => `<div><span>${t}</span><b>${v}</b><small>${s}</small></div>`).join('')}</div>
    <div class="bparts">${b.parts.map(p => `<div class="acc sub"><button class="acc-head"><span class="at">${p.t}</span>${icon('chev', 'chev')}</button><div class="acc-body"><div class="acc-inner">${p.h}</div></div></div>`).join('')}</div>`;
}
function breedBlock() {
  return `<div class="card breed-card" style="--i:1">
      <div class="seg" id="bseg"><span class="seg-pill"></span><button data-b="sedosa">Sedosa de Japón</button><button data-b="ponedora">Ponedora común</button></div>
      <div id="bpanel"></div>
    </div>
    <div class="card" style="--i:2">
      <div class="card-title">Qué cambia y qué no</div>
      <p class="small muted" style="margin:4px 0 10px">Los ajustes de la incubadora son los mismos, así que pueden ir juntas.</p>
      <table class="gtable cmp"><thead><tr><th></th><th>Sedosa</th><th>Ponedora</th></tr></thead>
      <tbody>${BREED_TABLE.map(([t, a, b]) => b === '=' ? `<tr class="same"><th>${t}</th><td colspan="2">${a}</td></tr>` : `<tr><th>${t}</th><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody></table>
      <button class="see3d" id="guide-3d">${icon('eye')}<span>Ver los dos huevos en 3D</span>${icon('right')}</button>
    </div>`;
}
function bindBreeds(el) {
  const seg = el.querySelector('#bseg'), panel = el.querySelector('#bpanel'), pill = seg.querySelector('.seg-pill');
  const pick = (k, anim) => {
    guideBreed = k;
    const btn = seg.querySelector(`[data-b="${k}"]`);
    pill.style.left = btn.offsetLeft + 'px'; pill.style.width = btn.offsetWidth + 'px';
    seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === btn));
    panel.innerHTML = `<div class="${anim ? 'dev-swap' : ''}" style="--dx:${k === 'sedosa' ? -18 : 18}px">${breedPanel(k)}</div>`;
    bindSpins(panel); bindAcc(panel);
  };
  seg.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { if (b.dataset.b !== guideBreed) pick(b.dataset.b, true); }));
  // Primero el contenido (para que bindAcc general no lo enlace dos veces se rellena después)
  requestAnimationFrame(() => pick(guideBreed, false));
  el.querySelector('#guide-3d').addEventListener('click', () => open3D(clamp(todayIdx(), 0, 21), guideBreed));
}

/* ============ Arranque ============ */
// Versión de prueba en el ordenador: se avisa para no confundirla con la publicada.
if (['localhost', '127.0.0.1'].includes(location.hostname)) document.body.classList.add('pre');
// Pide al navegador que no borre los datos por falta de espacio o de uso.
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
applyTheme();
headerLabel();
go('hoy');

// Si la app queda abierta, al volver a ella se refresca el día.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && !params.get('hoy')) {
    const n = new Date();
    if (keyOf(n) !== keyOf(NOW)) location.reload();
  }
});

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  // Cuando se publica una versión nueva, la app se recarga sola para mostrarla.
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && !reloaded) { reloaded = true; location.reload(); }
  });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(() => {});
}
