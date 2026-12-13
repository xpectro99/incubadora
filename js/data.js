/* Datos de la incubación: desarrollo diario, fases, parámetros y guía. */
'use strict';

const INCUBATION_DAYS = 21;

/* Lo que ocurre dentro del huevo cada día (día 0 = día de la puesta en la incubadora). */
const EMBRYO = [
  { t: 'Empieza el viaje', d: 'Al calentarse, el disco germinal (blastodermo) despierta. Las células, que estaban en reposo, comienzan a dividirse de nuevo.' },
  { t: 'Se dibuja el eje', d: 'Aparece la línea primitiva, el «plano» del futuro pollito. Hacia las 20 horas se forman el tubo neural y los primeros somitas, de donde saldrán músculos y vértebras.' },
  { t: 'Late el corazón', d: 'Hacia las 44 horas el corazón da su primer latido. Empiezan a formarse los vasos sanguíneos que recorren la yema, junto con el oído y los ojos.' },
  { t: 'Brotes de alas y patas', d: 'Ya se ve el corazón latiendo y una red de vasos. Aparecen los esbozos de alas, patas y nariz, y se forma el amnios, la bolsa que lo protege.' },
  { t: 'El ojo se oscurece', d: 'El ojo se pigmenta y se vuelve muy visible. Se forma la lengua y el alantoides, el órgano que le permitirá respirar a través de la cáscara.' },
  { t: 'Codos y rodillas', d: 'Aparecen las articulaciones de las extremidades y los órganos reproductores. El embrión mide ya alrededor de un centímetro.' },
  { t: 'Primeros movimientos', d: 'Empieza a formarse el pico y el embrión hace sus primeros movimientos voluntarios.' },
  { t: 'Ovoscopia: la «araña»', d: 'Al trasluz se ve un punto oscuro (el ojo) rodeado de venas finas, como una araña. Se distinguen los dedos y comienza la cresta.' },
  { t: 'Nacen las plumas', d: 'Se forman los folículos de las plumas. El embrión flota en el líquido amniótico y se mueve cada vez más.' },
  { t: 'Ya parece un ave', d: 'El embrión tiene aspecto claro de pájaro. Se abre la boca y las uñas empiezan a formarse.' },
  { t: 'El diente de eclosión', d: 'El pico se endurece y aparece la carúncula, el «diente» con el que romperá la cáscara. Los dedos ya están separados.' },
  { t: 'Se cierra el abdomen', d: 'La pared abdominal se va cerrando y la cresta se vuelve dentada. Los vasos del alantoides ocupan casi toda la cáscara.' },
  { t: 'Dedos completos', d: 'Los dedos están totalmente formados y aparecen los primeros plumones. En las sedosas se distinguen ya los cinco dedos.' },
  { t: 'Escamas y uñas', d: 'Aparecen las escamas de las patas y se definen las uñas. El cuerpo se cubre poco a poco de plumón.' },
  { t: 'Ovoscopia: masa oscura', d: 'El embrión ocupa gran parte del huevo y gira la cabeza hacia la cámara de aire (el extremo ancho). Al trasluz se ve una masa oscura con la cámara de aire bien marcada.' },
  { t: 'Órganos en su sitio', d: 'El intestino empieza a entrar en el abdomen. El pollito sigue creciendo deprisa.' },
  { t: 'Plumón completo', d: 'Pico, uñas y escamas son ya duros. El plumón cubre todo el cuerpo y la clara está casi consumida: ahora se alimenta de la yema.' },
  { t: 'Se coloca para nacer', d: 'El pico apunta hacia la cámara de aire. El líquido amniótico disminuye y el pollito ocupa casi todo el espacio.' },
  { t: 'Bloqueo (lockdown)', d: 'El crecimiento está casi terminado y el pollito adopta la postura de eclosión. La yema todavía está fuera de su cuerpo. Desde hoy, no se gira ni se abre la incubadora.' },
  { t: 'Picado interno', d: 'La yema empieza a entrar en el abdomen. El pollito rompe la membrana de la cámara de aire y respira aire por primera vez. A veces se le oye piar dentro del huevo.' },
  { t: 'Picado externo', d: 'La yema queda absorbida y el ombligo se cierra. Con el diente de eclosión hace un primer agujero en la cáscara. Puede descansar muchas horas: es normal.' },
  { t: '¡Día de eclosión!', d: 'El pollito gira dentro del huevo cortando la cáscara en círculo (el «zip») y empuja hasta salir. Puede tardar de 12 a 24 horas desde el primer agujero. No hay que ayudarle.' }
];

/* Fases de la incubación. */
const PHASES = [
  { id: 'dev',   name: 'Desarrollo', from: 0,  to: 17, color: 'var(--sage)',  temp: '37,5 – 37,7 °C', hum: '45 – 55 %', turn: 'Sí, 3 o 5 veces al día' },
  { id: 'lock',  name: 'Bloqueo',    from: 18, to: 20, color: 'var(--slate)', temp: '37,2 – 37,5 °C', hum: '65 – 75 %', turn: 'No, nunca' },
  { id: 'hatch', name: 'Eclosión',   from: 21, to: 23, color: 'var(--hatch)', temp: '37,2 – 37,5 °C', hum: '65 – 75 %', turn: 'No' }
];

/* Rangos ideales (incubadora de aire forzado, con ventilador). */
const RANGES = {
  temp: { min: 37.3, max: 37.8, ideal: [37.5, 37.7], lockIdeal: [37.2, 37.5], scaleMin: 36.5, scaleMax: 38.5 },
  hum:  { dev: [45, 55], lock: [65, 75], scaleMin: 30, scaleMax: 85 }
};

/* Hitos destacados del calendario. */
const MILESTONES = [
  { day: 0,  icon: 'egg',     title: 'Puesta en incubadora', short: 'Inicio' },
  { day: 7,  icon: 'candle',  title: 'Primera ovoscopia', short: 'Ovoscopia' },
  { day: 14, icon: 'candle',  title: 'Segunda ovoscopia', short: 'Ovoscopia' },
  { day: 18, icon: 'lock',    title: 'Bloqueo: dejar de girar y subir humedad', short: 'Bloqueo' },
  { day: 20, icon: 'pip',     title: 'Picado: posibles primeros agujeros', short: 'Picado' },
  { day: 21, icon: 'chick',   title: 'Día previsto de eclosión', short: 'Eclosión' }
];

/* Tareas de cada día según la fase. */
function tasksForDay(day, autoTurn) {
  const t = [];
  if (day < 0) return t;
  if (day <= 17) {
    if (autoTurn) {
      t.push({ id: 'turnAuto', label: 'Comprobar que el volteo automático funciona', hint: 'Mira que la bandeja haya cambiado de posición' });
    } else {
      t.push({ id: 'turn1', label: 'Girar los huevos · mañana', hint: 'Hacia las 8:00' });
      t.push({ id: 'turn2', label: 'Girar los huevos · tarde', hint: 'Hacia las 15:00' });
      t.push({ id: 'turn3', label: 'Girar los huevos · noche', hint: 'Hacia las 22:00' });
    }
  }
  t.push({ id: 'temp', label: 'Revisar la temperatura', hint: day >= 18 ? 'Ideal 37,2 – 37,5 °C' : 'Ideal 37,5 – 37,7 °C' });
  t.push({ id: 'hum', label: 'Revisar la humedad', hint: day >= 18 ? 'Ideal 65 – 75 %' : 'Ideal 45 – 55 %' });
  t.push({ id: 'water', label: 'Rellenar el agua si hace falta', hint: day >= 18 ? 'Por los orificios, sin abrir la tapa' : 'Agua templada, nunca fría' });
  if (day === 7 || day === 14) t.push({ id: 'candle', label: 'Hacer la ovoscopia', hint: 'En una habitación a oscuras, rápido (menos de 10 min fuera)' });
  if (day === 17) t.push({ id: 'prep', label: 'Preparar el bloqueo de mañana', hint: autoTurn ? 'Agua extra y saber cómo apagar o retirar el volteo' : 'Agua extra, retirar volteador si lo hay' });
  if (day === 18) {
    t.push({ id: 'candle', label: 'Última ovoscopia (opcional)', hint: 'Antes de cerrar' });
    t.push({ id: 'stopTurn', label: autoTurn ? 'Apagar o retirar el volteo automático' : 'Dejar de girar los huevos', hint: 'Huevos tumbados, el extremo ancho algo más alto' });
    t.push({ id: 'humUp', label: 'Subir la humedad a 65 – 75 %', hint: 'Añadir agua o esponjas húmedas' });
  }
  if (day >= 19 && day <= 23) t.push({ id: 'noOpen', label: 'No abrir la incubadora', hint: 'Abrirla hace caer la humedad y pega la membrana' });
  if (day >= 21) t.push({ id: 'brooder', label: 'Tener la criadora lista a 35 °C', hint: 'Pollitos secos: pasan tras 12 – 24 h' });
  return t;
}

/* Consejo del día. */
const TIPS = [
  'Marca cada huevo con lápiz: una X en un lado y una O en el otro. Así sabrás siempre si los has girado.',
  'Lávate las manos antes de tocar los huevos: la grasa de la piel tapa los poros de la cáscara.',
  'Las primeras 24 horas la temperatura puede tardar en estabilizarse. No la ajustes a cada rato.',
  'Coloca la incubadora lejos de ventanas, radiadores y corrientes de aire. En diciembre, mejor en una habitación interior.',
  'Gira siempre un número impar de veces al día: así los huevos no pasan dos noches seguidas del mismo lado.',
  'Un termómetro de referencia aparte del de la incubadora te ahorrará disgustos: comprueba que coinciden.',
  'Si un huevo huele mal o rezuma, retíralo enseguida: podría explotar y contaminar los demás.',
  'Mañana es la primera ovoscopia. Busca una linterna potente y una habitación a oscuras.',
  'La cámara de aire debe crecer poco a poco. Si crece muy deprisa, sube un poco la humedad; si crece poco, bájala.',
  'Los huevos de cáscara marrón (las ponedoras) se ven peor al trasluz. Es normal no distinguir tanto.',
  'Un apagón corto no es grave: los embriones aguantan bastante bien el frío unas horas. Tapa la incubadora con una manta.',
  'Los huevos de sedosa son pequeños, de unos 35 a 45 g. Por eso a veces eclosionan medio día antes.',
  'No hace falta enfriar ni rociar los huevos en una incubadora casera.',
  'Las sedosas tienen la piel, la carne y los huesos de color oscuro. Es una de sus rarezas más curiosas.',
  'Mañana toca la segunda ovoscopia: los huevos que sigan vivos se verán casi llenos y oscuros.',
  'Si los huevos se mueven ligeramente solos en la ovoscopia, ¡es el pollito!',
  'Ve preparando la criadora: caja grande, lámpara o placa de calor, viruta y bebedero poco profundo.',
  'Mañana es el bloqueo. Ten agua templada a mano para subir la humedad.',
  'Desde hoy, paciencia: la incubadora no se abre. Cada apertura puede secar la membrana del huevo.',
  'Si oyes piar dentro de un huevo, el pollito ya respira en la cámara de aire. ¡Queda poco!',
  'Entre el picado y la salida pueden pasar 24 horas. El pollito descansa para absorber la yema: no le ayudes.',
  'Deja a los pollitos en la incubadora hasta que estén secos y esponjosos. No necesitan comer las primeras 24 – 48 h.',
  'Si algún huevo no ha eclosionado, espera hasta el día 23 o 24 antes de darlo por perdido.',
  'Retira las cáscaras con cuidado cuando hayan nacido todos, sin bajar demasiado la humedad.'
];

/* Consejos que cambian cuando la incubadora gira sola los huevos. */
const AUTO_TIPS = {
  0: 'Tu incubadora gira sola los huevos: no hace falta tocarlos. Basta con comprobar una vez al día que la bandeja se mueve.',
  4: 'Mira de vez en cuando que ningún huevo se haya quedado atascado o volcado en el volteador automático.',
  17: 'Mañana es el bloqueo: hay que apagar o retirar el volteo automático y subir la humedad. Ten agua templada a mano.'
};

/* Estados posibles de cada huevo. */
const EGG_STATES = {
  unknown:   { label: 'Sin revisar',   short: 'En curso',   color: 'var(--ink-3)' },
  alive:     { label: 'Se desarrolla', short: 'Vivo',       color: 'var(--sage)' },
  doubtful:  { label: 'Dudoso',        short: 'Dudoso',     color: 'var(--gold)' },
  pipped:    { label: 'Picado',        short: 'Picado',     color: 'var(--slate)' },
  hatched:   { label: '¡Nacido!',      short: 'Nacido',     color: 'var(--hatch)' },
  discarded: { label: 'Descartado',    short: 'Descartado', color: 'var(--rose)' }
};

/* Estados que se pueden elegir mientras el huevo sigue en la puesta. */
const ACTIVE_STATES = ['unknown', 'alive', 'doubtful', 'pipped', 'hatched'];

/* Numeración real de la incubadora: 4, 5 y 6 son de ponedora; el resto, sedosas. */
const LAYER_NUMBERS = [4, 5, 6];
const breedOfNumber = n => LAYER_NUMBERS.includes(n) ? 'ponedora' : 'sedosa';

/* Resultado de cada ovoscopia. */
const CANDLE_OPTS = [
  { v: 'alive',    label: 'Vivo',     color: 'var(--sage)' },
  { v: 'doubtful', label: 'Dudoso',   color: 'var(--gold)' },
  { v: 'clear',    label: 'Claro',    color: 'var(--ink-3)' },
  { v: 'stopped',  label: 'Detenido', color: 'var(--rose)' }
];

/* Motivos para descartar un huevo de la puesta. */
const DISCARD_REASONS = {
  clear:    { label: 'No incubado (claro)', hint: 'Al trasluz no hay venas ni embrión: no estaba fecundado.' },
  stopped:  { label: 'Embrión detenido',    hint: 'Anillo de sangre o dejó de crecer.' },
  exploded: { label: 'Explotado',           hint: 'Ha reventado dentro de la incubadora. Limpia bien la zona.' },
  cracked:  { label: 'Roto o agrietado',    hint: 'La cáscara se ha dañado y puede contaminarse.' },
  smell:    { label: 'Mal olor o rezuma',   hint: 'Riesgo de que explote: mejor retirarlo cuanto antes.' },
  nohatch:  { label: 'No eclosionó',        hint: 'Pasado el día 23 – 24 sin señales de vida.' },
  other:    { label: 'Otro motivo',         hint: '' }
};

/* Tipos de anotación del seguimiento individual. */
const LOG_TYPES = {
  obs:     { label: 'Observación',  icon: 'eye' },
  move:    { label: 'Se mueve',     icon: 'move' },
  sound:   { label: 'Pía',          icon: 'sound' },
  damage:  { label: 'Daño o grieta', icon: 'crack' },
  smell:   { label: 'Olor',         icon: 'drop' },
  weight:  { label: 'Peso',         icon: 'scale' },
  candle:  { label: 'Ovoscopia',    icon: 'candle', auto: true },
  state:   { label: 'Estado',       icon: 'egg', auto: true },
  discard: { label: 'Descartado',   icon: 'x', auto: true },
  restore: { label: 'Vuelve a la puesta', icon: 'rotate', auto: true },
  hatch:   { label: '¡Nacido!',     icon: 'chick', auto: true }
};

/* Guía de consulta. */
const GUIDE = [
  {
    id: 'params', title: 'Temperatura y humedad', sub: 'Los dos números que importan',
    html: `
      <p>En una incubadora con ventilador (aire forzado) la temperatura debe ser estable durante los 21 días. Mejor una décima de menos que una de más: el exceso de calor es mucho más dañino que el frío.</p>
      <table class="gtable">
        <thead><tr><th>Días</th><th>Temp.</th><th>Humedad</th><th>Girar</th></tr></thead>
        <tbody>
          <tr><td>0 – 17</td><td>37,5 – 37,7 °C</td><td>45 – 55 %</td><td>Sí</td></tr>
          <tr><td>18 – 21</td><td>37,2 – 37,5 °C</td><td>65 – 75 %</td><td>No</td></tr>
        </tbody>
      </table>
      <p class="note">En una incubadora sin ventilador (aire quieto) se mide en lo alto del huevo y se trabaja a unos 38,3 °C.</p>
      <h4>Señales de alarma</h4>
      <ul>
        <li><b>Más de 38,5 °C</b> durante horas: riesgo serio. Bájala poco a poco.</li>
        <li><b>Menos de 36 °C</b>: el desarrollo se frena y la eclosión se retrasa.</li>
        <li><b>Humedad muy baja al final</b>: la membrana se seca y el pollito se queda pegado.</li>
      </ul>`
  },
  {
    id: 'turn', title: 'El volteo', sub: 'Automático hasta el día 17',
    html: `
      <p>Girar los huevos evita que el embrión se pegue a la membrana de la cáscara y ayuda a que use bien los nutrientes.</p>
      <p><b>Vuestra incubadora lo hace sola</b>, así que no hace falta tocarlos. Solo hay que:</p>
      <ul>
        <li>Comprobar una vez al día que la bandeja cambia de posición.</li>
        <li>Mirar que ningún huevo se haya atascado o volcado.</li>
        <li>El <b>día 18</b> (31 de diciembre), <b>apagar o retirar el volteo</b> y dejar los huevos tumbados.</li>
      </ul>
      <h4>Si algún día hubiera que girarlos a mano</h4>
      <ul>
        <li>Al menos <b>3 veces al día</b>, mejor un número impar (3 o 5).</li>
        <li>Gíralos con suavidad media vuelta, alternando el sentido.</li>
        <li>Marca una <b>X</b> y una <b>O</b> con lápiz en lados opuestos para controlar.</li>
        <li>El día 18 se deja de girar por completo.</li>
      </ul>`
  },
  {
    id: 'candle', title: 'Ovoscopia', sub: 'Mirar el huevo al trasluz',
    html: `
      <p>En una habitación a oscuras, apoya una linterna potente en el extremo ancho del huevo. Hazlo rápido: menos de 10 minutos fuera de la incubadora y con las manos limpias.</p>
      <div class="candles">
        <figure><div class="cegg c7"></div><figcaption><b>Día 7</b>Punto oscuro con venas: vivo</figcaption></figure>
        <figure><div class="cegg c14"></div><figcaption><b>Día 14</b>Masa oscura y cámara de aire</figcaption></figure>
        <figure><div class="cegg c18"></div><figcaption><b>Día 18</b>Casi todo oscuro</figcaption></figure>
      </div>
      <h4>Lo que puedes encontrar</h4>
      <ul>
        <li><b>Claro</b>: se ve como un huevo fresco, solo la yema en sombra. No estaba fecundado.</li>
        <li><b>Anillo de sangre</b>: un círculo rojo sin venas. El embrión murió pronto: hay que retirarlo.</li>
        <li><b>Dudoso</b>: no lo tienes claro. Déjalo y vuelve a mirar en unos días.</li>
      </ul>
      <p class="note">La cáscara de las sedosas es clara y se ve bien. La de las ponedoras suele ser marrón y cuesta más: no descartes ninguno con prisa.</p>`
  },
  {
    id: 'lock', title: 'El bloqueo', sub: 'Día 18: se cierra la incubadora',
    html: `
      <p>El día 18 (este año cae en <b>Nochevieja</b>) los pollitos se colocan para nacer. A partir de ahí:</p>
      <ul>
        <li>Se deja de girar y se retira el volteador si lo hay.</li>
        <li>Se sube la humedad a <b>65 – 75 %</b>.</li>
        <li>Los huevos se dejan tumbados, con el extremo ancho ligeramente elevado.</li>
        <li><b>No se abre la tapa</b> hasta que hayan nacido todos o hayan pasado 24 h del último.</li>
      </ul>`
  },
  {
    id: 'hatch', title: 'La eclosión', sub: 'Días 20 a 22',
    html: `
      <ol class="steps">
        <li><b>Picado interno.</b> Rompe la membrana de la cámara de aire. A veces se oye piar.</li>
        <li><b>Picado externo.</b> Aparece una pequeña grieta o agujero. Después suele descansar varias horas.</li>
        <li><b>Zip.</b> Gira dentro del huevo cortando la cáscara en círculo.</li>
        <li><b>Salida.</b> Empuja y sale mojado y agotado. En unas horas estará seco y esponjoso.</li>
      </ol>
      <p><b>No le ayudes a salir.</b> Durante esas horas absorbe la yema y cierra los vasos sanguíneos; ayudarle antes de tiempo puede hacerle sangrar. Solo si han pasado más de 24 h desde el picado sin ningún avance, y con mucha prudencia, se plantea intervenir.</p>`
  },
  {
    id: 'brooder', title: 'Después de nacer', sub: 'La criadora',
    html: `
      <p>Los pollitos pasan a la criadora cuando están secos, entre 12 y 24 horas después de nacer. No necesitan comer ni beber las primeras 24 – 48 h, pero conviene ofrecerles agua templada y pienso de arranque.</p>
      <table class="gtable">
        <thead><tr><th>Semana</th><th>Temperatura bajo la fuente de calor</th></tr></thead>
        <tbody>
          <tr><td>1.ª</td><td>32 – 35 °C</td></tr>
          <tr><td>2.ª</td><td>29 – 32 °C</td></tr>
          <tr><td>3.ª</td><td>26 – 29 °C</td></tr>
          <tr><td>4.ª en adelante</td><td>Bajar 3 °C por semana</td></tr>
        </tbody>
      </table>
      <p class="note">Si se amontonan bajo la lámpara, tienen frío. Si se alejan y jadean, tienen calor. Si están repartidos y tranquilos, perfecto.</p>`
  },
  {
    id: 'silkie', title: 'Las sedosas de Japón', sub: 'Curiosidades de la raza',
    html: `
      <ul>
        <li><b>Plumaje de seda:</b> sus plumas no tienen los ganchitos que las unen, por eso parecen pelo. No son impermeables: evita que se mojen.</li>
        <li><b>Cinco dedos</b> en cada pata, en lugar de cuatro, y patas emplumadas.</li>
        <li><b>Piel y huesos oscuros</b>, casi negros, por la fibromelanosis. Los pollitos pueden tener el pico y las patas azuladas.</li>
        <li><b>Huevos pequeños</b> (35 – 45 g) de color crema. Pueden nacer unas horas antes que los de ponedora.</li>
        <li>Son las gallinas más <b>cluecas</b>: les encanta empollar, incluso huevos de otras aves.</li>
        <li>Los pollitos de sedosa son algo más delicados: vigila que no se enfríen y que el bebedero sea poco profundo.</li>
      </ul>`
  },
  {
    id: 'trouble', title: 'Problemas frecuentes', sub: 'Qué hacer si…',
    html: `
      <dl class="faq">
        <dt>Se va la luz</dt><dd>No abras la incubadora y tápala con una manta. Unas horas de frío suelen retrasar la eclosión, no la impiden.</dd>
        <dt>La temperatura sube sola</dt><dd>Revisa que no le dé el sol ni esté junto a un radiador. Baja el termostato en pasos de 0,1 °C.</dd>
        <dt>La humedad no sube</dt><dd>Añade más superficie de agua: una esponja o un recipiente ancho. Usa agua templada.</dd>
        <dt>Un huevo huele mal</dt><dd>Retíralo cuanto antes con cuidado: puede reventar y contaminar los demás.</dd>
        <dt>Pica y no avanza</dt><dd>Es normal que descanse hasta 12 – 24 h. Vigila sin abrir. Si hay sangre, no toques nada.</dd>
        <dt>Se retrasa la eclosión</dt><dd>Espera hasta el día 23 – 24. Una temperatura algo baja durante la incubación suele retrasarla.</dd>
      </dl>`
  }
];

/* Genera un calendario .ics con los hitos (y, si se pide, los recordatorios de volteo). */
function buildICS(startKey, withTurns) {
  const [y, m, d] = startKey.split('-').map(Number);
  const p = n => String(n).padStart(2, '0');
  const ymd = off => { const x = new Date(y, m - 1, d + off, 12); return `${x.getFullYear()}${p(x.getMonth() + 1)}${p(x.getDate())}`; };
  const stamp = '20261213T000000Z';
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Incubadora//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Incubadora'];
  const extra = {
    0: 'Huevos en la incubadora. 37,5 – 37,7 °C y 45 – 55 % de humedad.',
    7: 'Ovoscopia en una habitación a oscuras: busca la «araña» de venas y el ojo. Retira los claros y los anillos de sangre.',
    14: 'Segunda ovoscopia: masa oscura y cámara de aire marcada.',
    18: 'Dejar de girar, retirar el volteador y subir la humedad a 65 – 75 %. Desde hoy no se abre la incubadora.',
    20: 'Pueden aparecer los primeros picados. No abrir la incubadora.',
    21: 'Día previsto de eclosión. No ayudar a salir: puede tardar hasta 24 h desde el picado.'
  };
  MILESTONES.forEach(ms => {
    L.push('BEGIN:VEVENT', `UID:incubadora-${startKey}-d${ms.day}@incubadora`, `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${ymd(ms.day)}`, `DTEND;VALUE=DATE:${ymd(ms.day + 1)}`,
      `SUMMARY:🥚 Día ${ms.day} · ${ms.title}`, `DESCRIPTION:${(extra[ms.day] || '').replace(/,/g, '\\,')}`,
      'TRANSP:TRANSPARENT');
    if (ms.day > 0) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:Mañana: ${ms.title}`, 'TRIGGER:-PT4H', 'END:VALARM');
    L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${ms.title}`, 'TRIGGER:PT9H', 'END:VALARM', 'END:VEVENT');
  });
  if (withTurns) {
    [['080000', 'mañana'], ['150000', 'tarde'], ['220000', 'noche']].forEach(([h, n]) => {
      L.push('BEGIN:VEVENT', `UID:incubadora-${startKey}-giro-${h}@incubadora`, `DTSTAMP:${stamp}`,
        `DTSTART:${ymd(0)}T${h}`, `DURATION:PT10M`, 'RRULE:FREQ=DAILY;COUNT=18',
        `SUMMARY:🔄 Girar los huevos (${n})`, 'DESCRIPTION:Media vuelta suave. Revisa también temperatura y humedad.',
        'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Girar los huevos', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT');
    });
  }
  L.push('END:VCALENDAR');
  return L.join('\r\n') + '\r\n';
}

if (typeof module !== 'undefined') module.exports = { buildICS };
