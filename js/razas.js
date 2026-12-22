/* Diferencias entre sedosa de Japón y ponedora común, y calendario de ovoscopias. */
'use strict';

/* Ovoscopias: 7, 14 y 18 más un repaso el día 10 para dudosos y cáscaras marrones. */
const CANDLE_PLAN = [
  { day: 7,  name: 'Primera',  look: 'Red de venas con un punto oscuro: vivo.' },
  { day: 10, name: 'Repaso',   look: 'Solo dudosos y ponedoras: la cáscara marrón engaña el día 7.' },
  { day: 14, name: 'Segunda',  look: 'Masa oscura, venas y cámara de aire bien marcada.' },
  { day: 18, name: 'Última',   look: 'Casi todo oscuro. Antes de cerrar la incubadora.' }
];
const CANDLE_DAYS = CANDLE_PLAN.map(c => c.day);
const lastCandle = e => CANDLE_DAYS.slice().reverse().find(x => e.candles[x]);

/* Qué vigilar en cada raza según el día de incubación. */
const BREED_WATCH = [
  { to: 6, sedosa: 'Huevo pequeño: pierde agua con más facilidad. Mantén la humedad estable, sin picos.',
    ponedora: 'Nada especial: temperatura estable y no tocar los huevos.' },
  { to: 9, sedosa: 'Cáscara clara: las venas ya se ven bien. Si está totalmente claro, probablemente no estaba fecundado.',
    ponedora: 'Cáscara marrón: es fácil no ver nada aunque esté vivo. Ante la duda, no lo descartes todavía.' },
  { to: 13, sedosa: 'Si el día 7 quedó alguna duda, ahora se resuelve: debe verse el embrión y moverse.',
    ponedora: 'Es el momento bueno para confirmar los que no se veían claros el día 7.' },
  { to: 17, sedosa: 'Ten la criadora preparada antes del bloqueo: las sedosas pueden adelantarse.',
    ponedora: 'Se verá casi todo oscuro. Fíjate en la cámara de aire y en si hay movimiento.' },
  { to: 18, sedosa: 'Cierra a primera hora: alguna sedosa puede picar ya mañana.',
    ponedora: 'Última comprobación antes de cerrar. Después, ni volteo ni aperturas.' },
  { to: 20, sedosa: 'Puede empezar a picar ya. Si nace antes que las demás, espera seca dentro de la incubadora.',
    ponedora: 'Lo normal es que aún no haya señales, o que se oiga piar. No es un retraso.' },
  { to: 99, sedosa: 'Recién nacida se enfría pronto. Seca del todo y directa al calor, sin golpes en la cabeza.',
    ponedora: 'Día 21, su fecha habitual. Puede alargarse hasta el 22 o 23 sin que pase nada.' }
];
const breedWatch = (breed, day) => BREED_WATCH.find(w => day <= w.to)[breed];

const BREEDS = {
  sedosa: {
    name: 'Sedosa de Japón', nums: '1, 2, 3, 7, 8, 9 y 10',
    lead: 'Se incuba igual que cualquier gallina, pero el huevo es más pequeño, puede adelantarse y el pollito es más delicado.',
    facts: [['Huevo', '36 – 40 g', 'crema o blanco'], ['Eclosión', 'Día 19 – 22', 'lo normal, 20 – 21'], ['Dedos', '5 por pata', 'y patas con pluma']],
    parts: [
      { t: 'El huevo y la ovoscopia', h: `<ul>
        <li>La cáscara clara deja ver <b>bien las venas desde el día 7</b>.</li>
        <li>Al ser pequeño pierde agua en mayor proporción. La <b>cámara de aire</b> es la mejor pista: si crece muy deprisa, sube un poco la humedad.</li>
        <li>Es más habitual que haya <b>huevos sin fecundar</b>: el plumón que rodea la cloaca estorba en la monta. No es un fallo de la incubadora.</li></ul>` },
      { t: 'La eclosión', h: `<ul>
        <li>Puede <b>adelantarse un día o más</b>. Ten la criadora lista desde el día 19 (1 de enero).</li>
        <li>Los criadores describen una cáscara dura: la <b>humedad alta del bloqueo</b> importa, y no conviene abrir la tapa.</li>
        <li>Algunos pollitos con el <b>cráneo muy abombado</b> pican y no consiguen terminar. Si uno lleva muchas horas parado, consulta antes de intervenir.</li></ul>` },
      { t: 'Las primeras semanas', h: `<ul>
        <li><b>La cabeza es su punto débil.</b> En muchas sedosas el cráneo no cierra del todo bajo el moño. Evita golpes, caídas y picotazos.</li>
        <li><b>Que no se mojen.</b> Su plumón no repele el agua: bebedero muy poco profundo, con canicas o piedrecitas.</li>
        <li><b>Más calor y menos corrientes</b>: unos 35 °C bajo la fuente de calor la primera semana, con una zona fresca para apartarse.</li>
        <li>Mira que coman: son tranquilas y las ponedoras pueden <b>apartarlas del comedero</b>. Pon dos comederos y dos bebederos.</li>
        <li><b>Cuello torcido</b> o cabeza hacia atrás: veterinario. Puede ser un golpe, falta de vitamina E o una enfermedad.</li></ul>` },
      { t: 'Lo que es normal en ellas', h: `<ul>
        <li><b>Piel, pico y huesos oscuros</b>, azulados o casi negros. No está enferma ni amoratada.</li>
        <li><b>Cinco dedos</b> en lugar de cuatro, y plumas en las patas.</li>
        <li><b>El sexo tarda en saberse</b>: suele haber que esperar varios meses.</li>
        <li>De adultas ponen unos 100 huevos al año y se quedan <b>cluecas</b> con mucha facilidad.</li></ul>` }
    ]
  },
  ponedora: {
    name: 'Ponedora común', nums: '4, 5 y 6',
    lead: 'La incubación de manual: 21 días. Lo que más cambia es la cáscara, que complica la ovoscopia.',
    facts: [['Huevo', '55 – 65 g', 'normalmente marrón'], ['Eclosión', 'Día 21', 'a veces 20 – 23'], ['Dedos', '4 por pata', 'sin pluma']],
    parts: [
      { t: 'El huevo y la ovoscopia', h: `<ul>
        <li>La cáscara marrón <b>tapa la luz</b>. El día 7 puede parecer claro y estar vivo.</li>
        <li>Por eso conviene <b>repetir el día 10</b> antes de descartar nada.</li>
        <li>Usa la linterna más potente que tengas, bien pegada al extremo ancho y totalmente a oscuras.</li>
        <li>La excepción: un <b>anillo de sangre</b> nítido, mal olor o que rezume. Ese se retira el mismo día.</li></ul>` },
      { t: 'La eclosión', h: `<ul>
        <li>Lo habitual es el <b>día 21</b> (3 de enero). Si las sedosas nacen antes, no significa que estas vayan mal.</li>
        <li>No abras para sacar a las primeras si hay <b>otro huevo picado</b>: la bajada de humedad puede pegar la membrana.</li>
        <li>Espera hasta el <b>día 23</b> antes de dar un huevo por perdido.</li></ul>` },
      { t: 'Las primeras semanas', h: `<ul>
        <li>Pollitos <b>más grandes y activos</b>: empiezan a comer y a correr antes.</li>
        <li>El mismo calor inicial, 32 – 35 °C, bajando unos 3 °C por semana.</li>
        <li>Al criarse con sedosas, vigila que <b>no las pisen ni les piquen el moño</b>. Si pasa, sepáralas con una rejilla.</li></ul>` },
      { t: 'Lo que conviene saber', h: `<ul>
        <li>Cerca de <b>la mitad serán machos</b>, como en cualquier raza.</li>
        <li>Si la madre es una ponedora híbrida comercial, las hijas <b>no tienen por qué salir iguales</b> ni poner tanto.</li>
        <li>El color del plumón depende también del gallo: amarillo, marrón o a rayas, todo es normal.</li>
        <li>De adultas rondan los 250 – 300 huevos al año y rara vez se quedan cluecas.</li></ul>` }
    ]
  }
};

const BREED_TABLE = [
  ['Temperatura', '37,5 – 37,7 °C', '='],
  ['Humedad', '45 – 55 %, luego 65 – 75 %', '='],
  ['Fin del volteo', 'Día 18', '='],
  ['Duración', '20 – 21 días', '21 días'],
  ['Primeros picados', 'Desde el día 19', 'Día 20 – 21'],
  ['Ver al trasluz', 'Fácil', 'Difícil: repetir el 10'],
  ['Tamaño del huevo', '36 – 40 g', '55 – 65 g'],
  ['Pollito', 'Delicado', 'Resistente']
];

const SOURCES = [
  ['Universidad de California: ovoscopia los días 7, 10 y 18', 'https://ccfruitandnuts.ucanr.edu/sites/default/files/2015-03/209956.pdf'],
  ['Texas A&M: ovoscopia entre los días 10 y 12', 'https://poultry.tamu.edu/wp-content/uploads/sites/14/2023/07/EPS-003-Tips-for-a-Successful-Hatch.pdf'],
  ['The Chicken Chick: días 7, 14 y 18, y cáscaras oscuras', 'https://the-chicken-chick.com/hatch-along-with-chicken-chick-part-4/'],
  ['Mississippi State: temperatura, humedad y volteo', 'https://extension.msstate.edu/agriculture/livestock/poultry/important-incubation-factors'],
  ['Cluckin: incubar huevos de sedosa (criador)', 'https://cluckin.net/incubating-and-hatching-silkie-eggs.html'],
  ['Wikipedia: la raza sedosa', 'https://en.wikipedia.org/wiki/Silkie_(chicken_breed)']
];
