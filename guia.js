/*
 * Guía de Lifo.
 *
 * JavaScript normal, sin librerías ni compilación. Lee los datos de datos.js y
 * dibuja la página. No se conecta a internet, no pide datos y no toca la cuenta
 * del juego. Lo único que guarda, en el propio navegador, es el último nivel
 * elegido con el deslizador.
 *
 * Índice:
 *   1. Utilidades
 *   2. De dónde sale cada objeto
 *   3. Piezas de la página (fichas, desplegables y recetas)
 *   4. Ventana de objeto y globo de ayuda
 *   5. Buscador general
 *   6. Plano de mapas
 *   7. Niveles
 *   8. Libros
 *   9. Mascotas, conjuntos y vasallos
 *  10. Navegación y arranque
 */

'use strict';

const { objetos, mapas, libros, criaturas, conjuntos, vasallos } = DATOS;

/* ---------- 1. Utilidades ---------- */

const $ = (id) => document.getElementById(id);

/** Convierte un texto en HTML seguro. Todo lo que viene de los datos pasa por aquí. */
const seguro = (texto) =>
  String(texto).replace(/[&<>"']/g, (letra) => `&#${letra.charCodeAt(0)};`);

/** 1234567 -> 1.234.567 */
const numero = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, '.');

/** Quita mayúsculas y tildes para poder comparar textos. */
const simplificar = (texto) =>
  texto.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const unir = (partes, separador = ' • ') => partes.filter(Boolean).join(separador);

const plural = (n, singular, varios) => `${n} ${n === 1 ? singular : varios}`;

const sinAnimaciones = window.matchMedia('(prefers-reduced-motion: reduce)');

/** El navegador puede tener bloqueado el almacenamiento: la guía funciona igual sin él. */
const CLAVE_NIVEL = 'lifo-nivel';

function leerNivelGuardado() {
  try {
    return Number(localStorage.getItem(CLAVE_NIVEL)) || 1;
  } catch {
    return 1;
  }
}

function guardarNivel(nivel) {
  try {
    localStorage.setItem(CLAVE_NIVEL, nivel);
  } catch {
    // Sin almacenamiento no se recuerda el nivel, y no pasa nada.
  }
}

/* ---------- 2. De dónde sale cada objeto ---------- */

const SIN_ORIGEN = 'Eventos, cofres o trueques';

const origenDe = (nombre) => objetos[nombre]?.origen ?? {};

/** Nivel desde el que lo vende el mercader, o 0 si no lo vende. */
function nivelMercader(nombre) {
  const { mercader } = origenDe(nombre);
  return mercader ? Math.max(mercader, objetos[nombre].nivel || 1) : 0;
}

/** Todas las formas de conseguir un objeto, una frase por cada una. */
function origenCompleto(nombre) {
  const origen = origenDe(nombre);
  const { valor } = objetos[nombre];
  const precio = valor ? `: ${numero(valor)} de oro` : '';

  const frases = [
    origen.mercader && `Mercader, desde el nivel ${nivelMercader(nombre)}${precio}`,
    origen.mapas && `Explorando ${origen.mapas.join(', ')}`,
    origen.criaturas && `Lo suelta: ${origen.criaturas.join(', ')}`,
    origen.trabajando && `Trabajando, desde el nivel ${origen.trabajando}`,
    origen.libros && `Se fabrica con: ${origen.libros.join(', ')}`,
    origen.bestias && `Bestias: ${origen.bestias.join('; ')}`,
    origen.vasallos && `Vasallos: ${origen.vasallos}`,
    origen.otro,
  ].filter(Boolean);

  return frases.length ? frases : ['La wiki no dice de dónde sale'];
}

/** La forma principal de conseguirlo, en pocas palabras. */
function origenBreve(nombre) {
  const origen = origenDe(nombre);
  const yMas = (lista) => (lista.length > 1 ? ` y ${lista.length - 1} más` : '');

  if (origen.mapas) return `Explora ${origen.mapas[0]}${yMas(origen.mapas)}`;
  if (origen.criaturas) return `Lo suelta ${origen.criaturas[0]}${yMas(origen.criaturas)}`;
  if (origen.trabajando) return `Trabajando, nivel ${origen.trabajando}`;
  if (origen.libros) return 'Se fabrica';
  if (origen.bestias) return `Bestia ${origen.bestias[0].split(',')[0]}`;
  if (origen.vasallos) return 'Vasallos';
  if (/calendario/.test(origen.otro)) return 'Calendario';
  if (/logros/.test(origen.otro)) return 'Premio de logro';
  if (/donaci/.test(origen.otro)) return 'Donación';
  return 'Eventos o trueques';
}

/** Recetas que producen cada objeto y objetos en los que se usa cada ingrediente. */
const recetasDe = {};
const seUsaEn = {};
const alimentaA = {};

for (const [libro, { recetas }] of Object.entries(libros)) {
  for (const receta of recetas) {
    (recetasDe[receta.objeto] ??= []).push({ ...receta, libro });
    for (const ingrediente of receta.ingredientes) {
      (seUsaEn[ingrediente.objeto] ??= new Set()).add(receta.objeto);
    }
  }
}

for (const [nombre, { mascota }] of Object.entries(objetos)) {
  for (const comida of mascota?.come ?? []) {
    (alimentaA[comida] ??= []).push(nombre);
  }
}

/* ---------- 3. Piezas de la página ---------- */

const AVISO_CODIGO_ORIGINAL = `
  <p class="aviso">
    Esto no sale en la wiki de la beta: viene del código abierto del Lifo original.
    En la beta podría ser distinto.
  </p>`;

/** "7 atq • 3 prot" */
function atributos({ ataque, proteccion, vida, energia }) {
  return unir([
    ataque && `${ataque} atq`,
    proteccion && `${proteccion} prot`,
    vida && `${vida} vida`,
    energia && `+${numero(energia)} energía`,
  ]);
}

const nivelYAtributos = (objeto) =>
  unir([objeto.nivel && `Nivel ${objeto.nivel}`, atributos(objeto)]);

/** Lo más útil de un hallazgo: sus atributos, su valor o su categoría. */
function resumenHallazgo(nombre) {
  const objeto = objetos[nombre];
  return (
    atributos(objeto) || (objeto.valor ? `Vale ${numero(objeto.valor)}` : objeto.categoria)
  );
}

function subtextoOrigen(nombre) {
  if (origenDe(nombre).mercader) {
    return `<small class="mercader">Mercader • ${numero(objetos[nombre].valor || 0)} de oro</small>`;
  }
  return `<small>${seguro(origenBreve(nombre))}</small>`;
}

/** Botón con el nombre de un objeto. Al pulsarlo se abre su ventana. */
function ficha(nombre, { detalle, cantidad = 1, conOrigen = !detalle } = {}) {
  return `
    <button class="ficha" data-objeto="${seguro(nombre)}">
      <b>${seguro(nombre)}${cantidad > 1 ? ` ×${numero(cantidad)}` : ''}</b>
      ${detalle ? `<small>${seguro(detalle)}</small>` : ''}
      ${conOrigen ? subtextoOrigen(nombre) : ''}
    </button>`;
}

const fichas = (nombres, crear = (nombre) => ficha(nombre)) =>
  `<div class="fichas">${nombres.map(crear).join('')}</div>`;

const fichasHallazgo = (nombres) =>
  fichas(nombres, (nombre) => ficha(nombre, { detalle: resumenHallazgo(nombre) }));

const fichasIngrediente = (ingredientes) =>
  fichas(ingredientes, ({ objeto, cantidad }) => ficha(objeto, { cantidad }));

const botonMapa = (mapa, texto = mapa, clase = '') =>
  `<button class="${clase}" data-mapa="${seguro(mapa)}">${seguro(texto)}</button>`;

/** Desplegable con título, avance de lo que hay dentro y un dato a la derecha. */
function desplegable({ titulo, avance = '', dato = '', cuerpo, abierto = false, grupo = false }) {
  return `
    <details class="desplegable ${grupo ? 'grupo' : ''}" ${abierto ? 'open' : ''}>
      <summary>
        <b>${seguro(titulo)}</b>
        <span class="avance">${seguro(avance)}</span>
        <span class="dato">${seguro(dato)}</span>
        <i class="flecha"></i>
      </summary>
      <div class="cuerpo">${cuerpo}</div>
    </details>`;
}

const listaOrigen = (nombre) => origenCompleto(nombre).map(seguro).join('<br>');

const porcentaje = (n) => `${String(n).replace('.', ',')} %`;

function cuerpoReceta(receta) {
  const objeto = objetos[receta.objeto];
  const fallo = receta.pierdeIngredientes
    ? '<span class="pierde">Si fallas, pierdes los ingredientes</span>'
    : '<span class="conserva">Si fallas, conservas los ingredientes</span>';

  return `
    <div class="receta">
      <div>
        ${objeto.energia ? `Da <b>${numero(objeto.energia)}</b> de energía<br>` : ''}
        Fabricar cuesta <b>${numero(receta.energia)}</b> de energía<br>
        Éxito: <b>${porcentaje(receta.exito)}</b><br>
        Aprender: ${seguro(receta.dificultad.toLowerCase())}<br>
        ${fallo}<br>
        <button class="enlace" data-objeto="${seguro(receta.objeto)}">Ver ficha</button>
      </div>
      ${fichasIngrediente(receta.ingredientes)}
    </div>`;
}

function cuerpoConjunto(nombre) {
  const { bonus, piezas } = conjuntos[nombre];
  return `
    <ul>${bonus.map((linea) => `<li>${seguro(linea)}</li>`).join('')}</ul>
    <h4>Piezas</h4>
    ${fichas(piezas, (pieza) =>
      ficha(pieza, { detalle: nivelYAtributos(objetos[pieza]) || 'Pieza' })
    )}`;
}

/* ---------- 4. Ventana de objeto y globo de ayuda ---------- */

const ventana = $('ventana');
const globo = $('globo');

function ventanaMascota({ nivelMaximo, ataque, proteccion, vida, come }) {
  return `
    <h4>Al nivel ${nivelMaximo}, su máximo</h4>
    <p>${ataque} de ataque, ${proteccion} de protección y ${vida} de vida. Come:</p>
    ${fichas(come)}`;
}

function ventanaReceta(receta) {
  const salen = receta.cantidad > 1 ? ` • salen ${receta.cantidad}` : '';
  return `
    <h4>Receta: ${seguro(receta.libro)}</h4>
    ${fichasIngrediente(receta.ingredientes)}
    <p class="tenue">
      Éxito ${porcentaje(receta.exito)} • cuesta ${numero(receta.energia)} de energía${salen}
    </p>`;
}

function ventanaUsos(nombre) {
  const usos = [...(seUsaEn[nombre] ?? [])];
  if (!usos.length) return '';
  if (usos.length <= 8) return `<h4>Sirve para fabricar</h4>${fichas(usos)}`;
  return desplegable({
    titulo: 'Sirve para fabricar',
    avance: usos.join(', '),
    dato: usos.length,
    cuerpo: fichas(usos),
  });
}

function abrirVentana(nombre) {
  const objeto = objetos[nombre];
  if (!objeto) return;
  ocultarGlobo();

  const valores = [
    ['Nivel', objeto.nivel],
    ['Ataque', objeto.ataque],
    ['Protección', objeto.proteccion],
    ['Vida', objeto.vida],
    ['Energía', objeto.energia],
    ['Valor', objeto.valor],
    ['Exp al encontrarlo', objeto.experiencia],
  ].filter(([, valor]) => valor);

  const tipo = unir([
    objeto.categoria,
    objeto.tipo,
    objeto.conjunto && `Conjunto ${objeto.conjunto}`,
  ]);
  const ensena = libros[nombre] && [...new Set(libros[nombre].recetas.map((r) => r.objeto))];

  $('ventana-contenido').innerHTML = `
    <h3 id="ventana-titulo">${seguro(nombre)}</h3>
    <p class="tenue">${seguro(tipo)}</p>
    ${objeto.descripcion ? `<p>${seguro(objeto.descripcion)}</p>` : ''}
    ${objeto.fueraDeLaWiki ? AVISO_CODIGO_ORIGINAL : ''}
    <div class="valores">
      ${valores.map(([t, v]) => `<div><b>${numero(v)}</b><small>${t}</small></div>`).join('')}
    </div>

    <h4>Cómo se consigue</h4>
    <ul>${origenCompleto(nombre).map((frase) => `<li>${seguro(frase)}</li>`).join('')}</ul>

    ${(recetasDe[nombre] ?? []).map(ventanaReceta).join('')}
    ${objeto.mascota ? ventanaMascota(objeto.mascota) : ''}
    ${alimentaA[nombre] ? `<h4>Alimenta a</h4>${fichas(alimentaA[nombre])}` : ''}
    ${ventanaUsos(nombre)}
    ${ensena ? `<h4>Enseña</h4>${fichas(ensena)}` : ''}
    ${
      objeto.conjunto
        ? desplegable({
            titulo: `Conjunto ${objeto.conjunto}`,
            avance: conjuntos[objeto.conjunto].bonus[0],
            dato: plural(conjuntos[objeto.conjunto].piezas.length, 'pieza', 'piezas'),
            cuerpo: cuerpoConjunto(objeto.conjunto),
          })
        : ''
    }
    ${
      objeto.categoria === 'Mapas'
        ? `<h4>Plano</h4><div class="botones">
            ${botonMapa(nombre.replace('Mapa: ', ''), 'Ver en el plano')}
          </div>`
        : ''
    }`;

  if (!ventana.open) ventana.showModal();
  ventana.scrollTop = 0;
  $('ventana-cerrar').focus();
}

function mostrarGlobo(elemento) {
  if (ventana.open) return;
  globo.innerHTML = listaOrigen(elemento.dataset.objeto);

  const caja = elemento.getBoundingClientRect();
  const alto = globo.offsetHeight;
  const izquierda = Math.min(caja.left, window.innerWidth - globo.offsetWidth - 8);
  const cabeArriba = caja.top > alto + 70;

  globo.style.left = `${Math.max(8, izquierda)}px`;
  globo.style.top = `${cabeArriba ? caja.top - alto - 8 : caja.bottom + 8}px`;
  globo.classList.add('visible');
}

function ocultarGlobo() {
  globo.classList.remove('visible');
}

$('ventana-cerrar').addEventListener('click', () => ventana.close());

ventana.addEventListener('click', (evento) => {
  // Un clic en el propio <dialog> es un clic en el fondo oscuro.
  if (evento.target === ventana) ventana.close();
});

document.addEventListener('pointerover', (evento) => {
  if (evento.pointerType !== 'mouse') return;
  const elemento = evento.target.closest('[data-objeto]');
  if (elemento) mostrarGlobo(elemento);
  else ocultarGlobo();
});

document.addEventListener('focusin', (evento) => {
  if (evento.target.matches('[data-objeto]:focus-visible')) mostrarGlobo(evento.target);
  else ocultarGlobo();
});

window.addEventListener('scroll', ocultarGlobo, { passive: true });

// Un único punto para todos los clics en objetos y mapas.
document.addEventListener('click', (evento) => {
  const mapa = evento.target.closest('[data-mapa]');
  const objeto = evento.target.closest('[data-objeto]');

  if (mapa) {
    const vieneDeFuera = ventana.open || !mapa.closest('#mapas');
    if (ventana.open) ventana.close();
    elegirMapa(mapa.dataset.mapa, vieneDeFuera);
  } else if (objeto) {
    abrirVentana(objeto.dataset.objeto);
  }
});

/* ---------- 5. Buscador general ---------- */

const MAX_RESULTADOS = 12;
const indiceBusqueda = Object.keys(objetos).map((nombre) => [nombre, simplificar(nombre)]);

function buscar() {
  const texto = simplificar($('buscar').value);
  if (!texto) {
    $('resultados').innerHTML = '';
    return;
  }

  const encontrados = indiceBusqueda
    .filter(([, simple]) => simple.includes(texto))
    .sort((a, b) => a[1].indexOf(texto) - b[1].indexOf(texto) || a[0].length - b[0].length)
    .slice(0, MAX_RESULTADOS);

  $('resultados').innerHTML =
    encontrados
      .map(
        ([nombre]) => `
          <button data-objeto="${seguro(nombre)}">
            <b>${seguro(nombre)}</b>${subtextoOrigen(nombre)}
          </button>`
      )
      .join('') || '<p>No hay ningún objeto con ese nombre.</p>';
}

$('buscar').addEventListener('input', buscar);
$('buscar').addEventListener('focus', buscar);

$('buscar').addEventListener('keydown', (evento) => {
  if (evento.key === 'Enter') $('resultados').querySelector('button')?.click();
  if (evento.key === 'Escape') $('resultados').innerHTML = '';
});

document.addEventListener('pointerdown', (evento) => {
  if (!evento.target.closest('.buscador')) $('resultados').innerHTML = '';
});

/* ---------- 6. Plano de mapas ---------- */

const MAPA_INICIAL = 'Campos de Lifo';
const RAREZAS = ['Comunes', 'Poco comunes', 'Raros', 'Muy raros', 'Épicos', 'Legendarios'];

/** Posición de cada parada en el plano: [columna, fila]. */
const POSICIONES = {
  'Campos de Lifo': [0, 1.5],
  'Bosques de Lifo': [1, 1.5],
  Cementerio: [1, 2.6],

  'Gruta helada': [2, 0],
  'Laberinto de hielo': [3, 0],
  'Montaña helada': [4, 0],
  'Cordillera helada': [5, 0],
  'Cima nevada': [6, 0],
  'Escalera al cielo': [7, 0],
  'Reino celestial': [8, 0],
  Limbo: [9, 0],

  'Cueva de la plata': [2, 3],
  'Mina de oro': [3, 3],
  'Descenso profundo': [4, 3],
  Inframundo: [5, 3],
  'Río de lava': [6, 3],
  'Centro de volcán': [7, 3],
  'Puertas del infierno': [8, 3],
  Purgatorio: [9, 3],

  Comarca: [6, 1],
  Biblioteca: [7, 1.75],
  'Torre del mago': [8, 1],
  Mazmorra: [9, 1],

  'Templo subterráneo': [9, 2.2],
  'Cueva submarina': [10, 2.2],
  'Mares de Lifo': [10, 3.2],
  'Artefacto náutico': [10, 4.2],
  'Ciudad acuática': [9, 4.2],

  Portal: [8, 4.2],
  'Planeta Aeron': [7, 4.75],
  'Luna Phobos': [6, 4.75],
  'Luna Aio': [5, 4.75],
  'Luna Dremek': [4, 4.75],

  Catacumbas: [0, 4.75],
  'Necrópolis': [1, 4.75],
};

/** Color y rótulo de cada línea. `en` es la posición del rótulo: [columna, fila]. */
const LINEAS = {
  inicio: { paradas: ['Campos de Lifo', 'Bosques de Lifo', 'Cementerio'] },
  cielo: { nombre: 'Rama del cielo', en: [2.1, 0.36], alineado: 'start', fila: 0 },
  infierno: { nombre: 'Rama del infierno', en: [2.1, 2.74], alineado: 'start', fila: 3 },
  saber: {
    nombre: 'Línea del saber',
    en: [9, 0.62],
    paradas: ['Comarca', 'Biblioteca', 'Torre del mago', 'Mazmorra'],
  },
  agua: {
    nombre: 'Línea del agua',
    en: [9.1, 3.8],
    paradas: [
      'Templo subterráneo',
      'Cueva submarina',
      'Mares de Lifo',
      'Artefacto náutico',
      'Ciudad acuática',
    ],
  },
  espacio: {
    nombre: 'Espacio',
    en: [8, 3.75],
    paradas: ['Portal', 'Planeta Aeron', 'Luna Phobos', 'Luna Aio', 'Luna Dremek'],
  },
  desconocido: {
    nombre: 'Origen desconocido',
    en: [0.5, 4.42],
    paradas: ['Catacumbas', 'Necrópolis'],
  },
};

/** Paradas con el rótulo encima o a un lado, para que no lo tape ninguna línea. */
const ROTULO_ENCIMA = new Set([
  ...Object.keys(POSICIONES).filter((mapa) => POSICIONES[mapa][1] === 0),
  'Campos de Lifo',
  'Cueva submarina',
]);
const ROTULO_AL_LADO = { Comarca: -1, 'Mares de Lifo': -1, Mazmorra: 1 };

const plano = $('plano');

const columnaAX = (columna) => 62 + columna * 111.5;
const filaAY = (fila) => 86 + fila * 112;
const punto = (mapa) => [columnaAX(POSICIONES[mapa][0]), filaAY(POSICIONES[mapa][1])];

const lineaDe = (mapa) =>
  Object.keys(LINEAS).find((clave) => {
    const { paradas, fila } = LINEAS[clave];
    return paradas ? paradas.includes(mapa) : POSICIONES[mapa][1] === fila;
  });

const destinosDe = (mapa) =>
  Object.keys(mapas).filter((otro) => mapas[otro].llegaDesde.includes(mapa));

/** Recorre los mapas desde el inicial para saber la ruta más corta a cada uno. */
function calcularRutas() {
  const anterior = {};
  const distancia = { [MAPA_INICIAL]: 0 };
  const pendientes = [MAPA_INICIAL];

  while (pendientes.length) {
    const actual = pendientes.shift();
    for (const destino of destinosDe(actual)) {
      if (destino in distancia) continue;
      distancia[destino] = distancia[actual] + 1;
      anterior[destino] = actual;
      pendientes.push(destino);
    }
  }
  return { anterior, distancia };
}

const { anterior, distancia } = calcularRutas();

function rutaHasta(mapa) {
  const ruta = [mapa];
  while (anterior[ruta[0]]) ruta.unshift(anterior[ruta[0]]);
  return ruta;
}

/** Puntos por los que pasa la línea entre dos paradas. */
function trazado(desde, hasta) {
  const [x1, y1] = punto(desde);
  const [x2, y2] = punto(hasta);

  if (desde === 'Portal') {
    return [[x1, y1], [x2 + 44, y1], [x2, y2]];
  }
  if (desde === 'Centro de volcán' && hasta === 'Templo subterráneo') {
    return [[x1, y1], [columnaAX(7.75), y2], [x2, y2]];
  }
  if (desde === 'Bosques de Lifo') {
    return [[x1, y1], [x1 + 24, y1], [x2 - 24, y2], [x2, y2]];
  }
  return [[x1, y1], [x2, y2]];
}

const aPath = (puntos) => `M${puntos.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L')}`;

/** Parte los nombres largos en dos renglones parecidos. */
function partirNombre(nombre) {
  const palabras = nombre.split(' ');
  if (palabras.length < 2 || nombre.length < 9) return [nombre];

  const cortes = palabras.slice(1).map((_, i) => [
    palabras.slice(0, i + 1).join(' '),
    palabras.slice(i + 1).join(' '),
  ]);
  const largo = (corte) => Math.max(corte[0].length, corte[1].length);
  return cortes.reduce((mejor, corte) => (largo(corte) < largo(mejor) ? corte : mejor));
}

function dibujarVia(desde, hasta) {
  const color = `stroke: var(--${lineaDe(hasta)})`;
  const camino = aPath(trazado(desde, hasta));

  // Discontinua: el mapa no se encuentra, se fabrica con un libro.
  if (mapas[hasta].fueraDeLaWiki) {
    return `<path class="via-discontinua" d="${camino}" style="${color}"/>`;
  }
  const retraso = distancia[desde] * 90;
  return `<path class="via" pathLength="1" d="${camino}"
    style="${color}; animation-delay: ${retraso}ms"/>`;
}

function dibujarParada(mapa) {
  const [x, y] = punto(mapa);
  const renglones = partirNombre(mapa);
  const lado = ROTULO_AL_LADO[mapa] ?? 0;
  const xTexto = x + lado * 20;

  let yTexto = y + 31;
  if (lado) yTexto = y - (renglones.length - 1) * 8;
  else if (ROTULO_ENCIMA.has(mapa)) yTexto = y - 22 - renglones.length * 16;

  const alineado = { '-1': 'end', 0: 'middle', 1: 'start' }[lado];
  const retraso = (distancia[mapa] ?? 4) * 90 + 150;
  const nombre = renglones
    .map((r, i) => `<tspan class="parada-nombre" x="${xTexto}" dy="${i ? 16 : 0}">${r}</tspan>`)
    .join('');

  return `
    <g class="parada" tabindex="0" role="button" data-mapa="${mapa}"
      aria-label="${mapa}, nivel ${mapas[mapa].nivel}" style="animation-delay: ${retraso}ms">
      <circle class="zona-tactil" r="27" cx="${x}" cy="${y}"/>
      <circle class="punto" r="11" cx="${x}" cy="${y}" style="stroke: var(--${lineaDe(mapa)})"/>
      <text y="${yTexto}" style="text-anchor: ${alineado}">
        ${nombre}<tspan class="parada-nivel" x="${xTexto}" dy="16">Nivel ${mapas[mapa].nivel}</tspan>
      </text>
    </g>`;
}

function dibujarPlano() {
  const vias = Object.keys(mapas).flatMap((hasta) =>
    mapas[hasta].llegaDesde
      // Biblioteca y Torre del mago se llevan la una a la otra: basta una línea.
      .filter((desde) => !(desde === 'Torre del mago' && hasta === 'Biblioteca'))
      .map((desde) => dibujarVia(desde, hasta))
  );

  const rotulos = Object.entries(LINEAS)
    .filter(([, linea]) => linea.nombre)
    .map(([clave, { nombre, en, alineado = 'middle' }]) => {
      const [x, y] = [columnaAX(en[0]), filaAY(en[1])];
      return `<text class="nombre-linea" x="${x}" y="${y}" text-anchor="${alineado}"
        style="fill: var(--${clave})">${nombre}</text>`;
    });

  plano.innerHTML = `
    ${vias.join('')}
    <path class="ruta" id="ruta" d=""/>
    ${rotulos.join('')}
    ${Object.keys(POSICIONES).map(dibujarParada).join('')}
    <g id="tren">
      <rect x="-17" y="-10" width="34" height="20" rx="7"/>
      <rect class="ventana-tren" x="-11" y="-5" width="22" height="7" rx="2"/>
    </g>`;
}

let animacionTren;

/** Mueve el tren por la ruta hasta la parada elegida. */
function moverTren(mapa, ruta) {
  const camino = $('ruta');
  const puntos = [punto(ruta[0])];
  for (let i = 1; i < ruta.length; i++) {
    puntos.push(...trazado(ruta[i - 1], ruta[i]).slice(1));
  }
  camino.setAttribute('d', ruta.length > 1 ? aPath(puntos) : '');
  cancelAnimationFrame(animacionTren);

  const separacion = ROTULO_ENCIMA.has(mapa) ? 24 : -24;
  const colocar = (x, y) =>
    $('tren').setAttribute('transform', `translate(${x} ${y + separacion})`);

  if (sinAnimaciones.matches || ruta.length < 2) {
    colocar(...punto(mapa));
    return;
  }

  const largo = camino.getTotalLength();
  const duracion = Math.min(1800, 500 + largo);
  const inicio = performance.now();

  const paso = (ahora) => {
    const t = Math.max(0, Math.min(1, (ahora - inicio) / duracion));
    const suave = t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2;
    const { x, y } = camino.getPointAtLength(largo * suave);
    colocar(x, y);
    if (t < 1) animacionTren = requestAnimationFrame(paso);
  };
  animacionTren = requestAnimationFrame(paso);
}

function textoRuta(mapa, ruta) {
  if (ruta.length > 1) {
    const paradas = ruta.map((parada) => botonMapa(parada, parada, 'enlace'));
    return `<span>Ruta más corta:</span>${paradas.join('<span>→</span>')}`;
  }
  return mapa === MAPA_INICIAL
    ? 'Es el mapa con el que empiezas.'
    : 'La wiki no dice cómo se consigue: quizá en eventos, cofres o trueques.';
}

/** Limbo y Purgatorio se fabrican con un libro y seis trozos de mapa. */
function comoSeFabrica(mapa) {
  const receta = recetasDe[`Mapa: ${mapa}`]?.[0];
  if (!receta) return '';
  return `
    <div>
      ${AVISO_CODIGO_ORIGINAL}
      <h4>Cómo se abre</h4>
      <p>
        Consigue ${seguro(receta.libro)} en ${seguro(mapas[mapa].llegaDesde[0])}, léelo y une
        los seis trozos: A, B y C salen en Reino celestial; D, E y F, en Puertas del infierno.
      </p>
      ${cuerpoReceta(receta)}
    </div>`;
}

function criaturasDelMapa(nombres) {
  if (!nombres.length) return '<p class="tenue">Aquí no hay criaturas: solo se explora.</p>';

  const cuerpo = nombres.map((nombre) => {
    const { nivel, suelta } = criaturas[nombre];
    return `
      <div class="criatura">
        <b>${seguro(nombre)}</b> <small>nivel ${nivel}</small>
        ${suelta.length ? fichasHallazgo(suelta) : '<br><small>No suelta nada</small>'}
      </div>`;
  });

  return desplegable({
    titulo: 'Criaturas',
    avance: nombres.map((nombre) => `${nombre} (${criaturas[nombre].nivel})`).join(', '),
    dato: nombres.length,
    cuerpo: cuerpo.join(''),
    abierto: true,
  });
}

function hallazgosDelMapa(hallazgos) {
  const rarezas = RAREZAS.filter((rareza) => hallazgos[rareza]);
  if (!rarezas.length) {
    return '<p class="tenue">La wiki todavía no enseña qué se encuentra explorando.</p>';
  }
  return rarezas
    .map((rareza) =>
      desplegable({
        titulo: rareza,
        avance: hallazgos[rareza].join(', '),
        dato: hallazgos[rareza].length,
        cuerpo: fichasHallazgo(hallazgos[rareza]),
      })
    )
    .join('');
}

function elegirMapa(nombre, desplazar = false) {
  const mapa = mapas[nombre];
  const ruta = rutaHasta(nombre);
  const destinos = destinosDe(nombre);

  if (desplazar) $('mapas').open = true;

  plano.querySelectorAll('.parada').forEach((parada) => {
    parada.classList.toggle('elegida', parada.dataset.mapa === nombre);
  });
  moverTren(nombre, ruta);
  $('elegir-mapa').value = nombre;

  $('ficha-mapa').innerHTML = `
    <div class="mapa-titulo">
      <h3>${seguro(nombre)}</h3>
      <span>Nivel <b>${mapa.nivel}</b></span>
      <span>Explorar cuesta <b>${mapa.energia}</b> de energía</span>
    </div>
    <div class="mapa-ruta">${textoRuta(nombre, ruta)}</div>
    ${comoSeFabrica(nombre)}
    ${criaturasDelMapa(mapa.criaturas)}
    ${hallazgosDelMapa(mapa.hallazgos)}
    ${
      mapa.libroExtra
        ? desplegable({
            titulo: 'Libro para abrir otro mapa',
            avance: mapa.libroExtra,
            cuerpo: AVISO_CODIGO_ORIGINAL + fichas([mapa.libroExtra]),
          })
        : ''
    }
    ${
      destinos.length
        ? desplegable({
            titulo: 'Desde aquí se llega a',
            avance: destinos.join(', '),
            dato: destinos.length,
            cuerpo: `<div class="botones">${destinos
              .map((destino) => botonMapa(destino, `${destino}, nivel ${mapas[destino].nivel}`))
              .join('')}</div>`,
          })
        : ''
    }`;

  // En pantallas estrechas, centra la parada elegida.
  const marco = $('plano-marco');
  const x = (punto(nombre)[0] / 1240) * plano.clientWidth;
  marco.scrollTo({
    left: x - marco.clientWidth / 2,
    behavior: sinAnimaciones.matches ? 'auto' : 'smooth',
  });

  if (desplazar) $('mapas').scrollIntoView();
}

/** Mapas en los que se puede encontrar cada objeto, explorando o luchando. */
const mapasQueDan = {};

for (const [nombre, mapa] of Object.entries(mapas)) {
  const hallazgos = Object.values(mapa.hallazgos).flat();
  const botin = mapa.criaturas.flatMap((criatura) => criaturas[criatura].suelta);
  for (const objeto of [...hallazgos, ...botin]) {
    (mapasQueDan[objeto] ??= new Set()).add(nombre);
  }
}

function resaltarMapas() {
  const texto = simplificar($('resaltar').value);
  const activo = texto.length > 1;
  const parecidos = activo
    ? Object.keys(mapasQueDan).filter((objeto) => simplificar(objeto).includes(texto))
    : [];
  const exactos = parecidos.filter((objeto) => simplificar(objeto) === texto);
  const elegidos = exactos.length ? exactos : parecidos;
  const encontrados = new Set(elegidos.flatMap((objeto) => [...mapasQueDan[objeto]]));

  plano.classList.toggle('filtrado', activo);
  plano.querySelectorAll('.parada').forEach((parada) => {
    parada.classList.toggle('resaltada', encontrados.has(parada.dataset.mapa));
  });

  if (!activo) {
    $('resaltados').textContent = '';
  } else if (!encontrados.size) {
    $('resaltados').textContent =
      'Ningún mapa da ese objeto. Prueba en el buscador de arriba.';
  } else {
    const que = elegidos.length > 3 ? `${elegidos.length} objetos` : elegidos.join(', ');
    const donde = [...encontrados].sort((a, b) => mapas[a].nivel - mapas[b].nivel);
    $('resaltados').textContent = `${que}: ${donde.join(', ')}.`;
  }
}

function prepararPlano() {
  dibujarPlano();

  $('elegir-mapa').innerHTML = Object.keys(mapas)
    .sort((a, b) => mapas[a].nivel - mapas[b].nivel)
    .map((n) => `<option value="${seguro(n)}">Nivel ${mapas[n].nivel}: ${seguro(n)}</option>`)
    .join('');

  $('lista-hallazgos').innerHTML = Object.keys(mapasQueDan)
    .sort((a, b) => a.localeCompare(b, 'es'))
    .map((objeto) => `<option value="${seguro(objeto)}"></option>`)
    .join('');

  $('elegir-mapa').addEventListener('change', (evento) => elegirMapa(evento.target.value));
  $('resaltar').addEventListener('input', resaltarMapas);

  plano.addEventListener('keydown', (evento) => {
    const parada = evento.target.closest('[data-mapa]');
    if (parada && (evento.key === 'Enter' || evento.key === ' ')) {
      evento.preventDefault();
      elegirMapa(parada.dataset.mapa);
    }
  });
}

/* ---------- 7. Niveles ---------- */

const ASCENSIONES = {
  10: 'Caballero helado (nivel 15)',
  20: 'Asesino de dragones (nivel 20)',
  40: 'Gladiador de la arena y Señor Abismal (nivel 40)',
  75: 'Guardián eterno (nivel 75)',
  100: 'Archidémono de Lifo (nivel 100)',
};

/** novedades[nivel] = { mapas, trabajando, mercader, equipo } */
const novedades = {};

function anotarNovedad(nivel, tipo, nombre) {
  if (!nivel) return;
  novedades[nivel] ??= {};
  (novedades[nivel][tipo] ??= []).push(nombre);
}

for (const [nombre, objeto] of Object.entries(objetos)) {
  if (objeto.categoria === 'Mapas') {
    anotarNovedad(objeto.nivel, 'mapas', nombre.replace('Mapa: ', ''));
    continue;
  }
  anotarNovedad(objeto.origen.trabajando, 'trabajando', nombre);
  anotarNovedad(nivelMercader(nombre), 'mercader', nombre);
  if (objeto.categoria === 'Equipamiento') anotarNovedad(objeto.nivel, 'equipo', nombre);
}

const NIVEL_MAXIMO = Math.max(...Object.keys(novedades).map(Number));
let nivelActual = 1;

function dibujarHistograma() {
  const alto = 74;
  const total = (nivel) => new Set(Object.values(novedades[nivel] ?? {}).flat()).size;
  const niveles = Array.from({ length: NIVEL_MAXIMO }, (_, i) => i + 1);
  // El nivel 1 tiene muchísimas más novedades: no cuenta para la escala.
  const maximo = Math.max(...niveles.slice(1).map(total));

  $('histograma').setAttribute('viewBox', `0 0 ${NIVEL_MAXIMO} ${alto}`);
  $('histograma').innerHTML = niveles
    .map((nivel) => {
      const cuantas = total(nivel);
      const h = cuantas ? Math.max(4, Math.min(1, cuantas / maximo) * alto) : 0;
      return `<rect x="${nivel - 0.9}" y="${alto - h}" width="0.8" height="${h}"/>`;
    })
    .join('');
}

const porTipoYValor = (a, b) => {
  const tipo = (nombre) => objetos[nombre].categoria + (objetos[nombre].tipo ?? '');
  return tipo(a).localeCompare(tipo(b)) || (objetos[b].valor ?? 0) - (objetos[a].valor ?? 0);
};

function fichaMapaNuevo(mapa) {
  const { llegaDesde } = mapas[mapa];
  let texto = 'Origen desconocido';
  if (llegaDesde.length) texto = `Sale en ${llegaDesde.join(' o ')}`;
  else if (mapa === MAPA_INICIAL) texto = 'Tu primer mapa';
  return `
    <button class="ficha" data-mapa="${seguro(mapa)}">
      <b>${seguro(mapa)}</b><small>${seguro(texto)}</small>
    </button>`;
}

function fichaNovedad(nombre, nivel) {
  const objeto = objetos[nombre];
  return ficha(nombre, {
    detalle: unir([
      objeto.tipo || objeto.categoria,
      atributos(objeto),
      objeto.nivel > nivel && `se equipa al ${objeto.nivel}`,
    ]),
  });
}

function fichaEquipo(nombre) {
  const objeto = objetos[nombre];
  return ficha(nombre, {
    detalle: unir([objeto.tipo, atributos(objeto)]),
    conOrigen: true,
  });
}

function elegirNivel(nivel) {
  nivelActual = Math.max(1, Math.min(NIVEL_MAXIMO, Math.trunc(nivel)));
  const n = nivelActual;
  const nuevas = novedades[n] ?? {};
  guardarNivel(n);

  $('nivel-barra').value = n;
  $('nivel-actual').value = n;
  [...$('histograma').children].forEach((barra, i) => {
    barra.classList.toggle('activo', i + 1 === n);
  });

  // Experiencia total para llegar al nivel n: 600 · n · (n − 1)
  const total = n > 1 ? `Llegar aquí pide ${numero(600 * n * (n - 1))} de experiencia en total. ` : '';
  $('nivel-experiencia').textContent =
    `${total}Pasar al ${n + 1} son ${numero(1200 * n)} más.`;

  const grupo = (titulo, lista, crearFicha, abierto) =>
    lista
      ? desplegable({
          titulo,
          avance: lista.join(', '),
          dato: lista.length,
          cuerpo: fichas(lista, crearFicha),
          abierto,
        })
      : '';
  const ordenar = (lista) => lista && [...lista].sort(porTipoYValor);
  const deEsteNivel = Object.keys(criaturas).filter(
    (nombre) => criaturas[nombre].nivel === n && criaturas[nombre].mapas.length
  );

  $('nivel-novedades').innerHTML =
    [
      ASCENSIONES[n] &&
        `<h4>Ascensión disponible</h4>
        <p>
          Rival: ${ASCENSIONES[n]}. Ascender da +20 % de experiencia y +10 % de oro para siempre.
        </p>`,
      grupo('Mapas nuevos', nuevas.mapas, fichaMapaNuevo, true),
      grupo(
        'Empiezan a salir trabajando',
        ordenar(nuevas.trabajando),
        (nombre) => fichaNovedad(nombre, n),
        true
      ),
      grupo('Nuevo en el mercader', ordenar(nuevas.mercader), (nombre) => fichaNovedad(nombre, n)),
      grupo('Ya te lo puedes equipar', ordenar(nuevas.equipo), fichaEquipo),
      deEsteNivel.length &&
        `<h4>Criaturas de tu nivel</h4>
        <p>${deEsteNivel
          .map((nombre) => seguro(`${nombre} en ${criaturas[nombre].mapas.join(', ')}`))
          .join('; ')}.</p>`,
    ]
      .filter(Boolean)
      .join('') ||
    '<p>En este nivel no se abre nada nuevo. Salta al siguiente con novedades.</p>';
}

/** Salta al siguiente nivel que cumpla la condición. */
function saltarNivel(condicion) {
  for (let nivel = nivelActual + 1; nivel <= NIVEL_MAXIMO; nivel++) {
    if (condicion(novedades[nivel])) {
      elegirNivel(nivel);
      return;
    }
  }
}

function prepararNiveles() {
  dibujarHistograma();
  $('nivel-barra').max = NIVEL_MAXIMO;

  $('nivel-barra').addEventListener('input', (evento) => elegirNivel(Number(evento.target.value)));
  $('nivel-menos').addEventListener('click', () => elegirNivel(nivelActual - 1));
  $('nivel-mas').addEventListener('click', () => elegirNivel(nivelActual + 1));
  $('siguiente-novedad').addEventListener('click', () => saltarNivel(Boolean));
  $('siguiente-mapa').addEventListener('click', () => saltarNivel((n) => n?.mapas));
}

/* ---------- 8. Libros ---------- */

const SIN_NIVEL = Infinity;

const TIPOS_LIBRO = {
  Todos: () => true,
  Comida: ({ recetas }) => recetas.some((r) => objetos[r.objeto].energia),
  Equipo: ({ recetas }) => recetas.some((r) => objetos[r.objeto].categoria === 'Equipamiento'),
  Materiales: ({ recetas }) => recetas.some((r) => objetos[r.objeto].categoria === 'Recursos'),
  'En el mercader': (_, nombre) => Boolean(origenDe(nombre).mercader),
};

const TRAMOS = [
  { titulo: 'Desde el principio (niveles 1 a 9)', desde: 1, hasta: 9 },
  { titulo: 'Niveles 10 a 19', desde: 10, hasta: 19 },
  { titulo: 'Niveles 20 a 39', desde: 20, hasta: 39 },
  { titulo: 'Niveles 40 en adelante', desde: 40, hasta: Number.MAX_SAFE_INTEGER },
  { titulo: 'Sin nivel: eventos, vasallos o fabricados', desde: SIN_NIVEL, hasta: SIN_NIVEL },
];

let tipoLibro = 'Todos';

/** Primer nivel en el que se puede conseguir un libro. */
function nivelLibro(nombre) {
  const { trabajando, mapas: enMapas = [] } = origenDe(nombre);
  return Math.min(
    nivelMercader(nombre) || SIN_NIVEL,
    trabajando || SIN_NIVEL,
    ...enMapas.map((mapa) => mapas[mapa].nivel)
  );
}

function resumenOrigenLibro(nombre) {
  const origen = origenDe(nombre);
  const otro = /calendario/.test(origen.otro) ? 'Calendario' : 'Eventos o trueques';
  return unir([
    origen.mercader && `Mercader: ${numero(objetos[nombre].valor)} de oro`,
    origen.trabajando && `Trabajando, nivel ${origen.trabajando}`,
    origen.mapas && `Explorando ${origen.mapas.join(', ')}`,
    origen.bestias && 'Bestias',
    origen.vasallos && 'Vasallos',
    origen.libros && 'Se fabrica',
    origen.otro && otro,
  ]);
}

function desplegableReceta(receta, abierto) {
  const ingredientes = receta.ingredientes.map(({ objeto }) => objeto).join(', ');
  return desplegable({
    titulo: receta.objeto + (receta.cantidad > 1 ? ` ×${receta.cantidad}` : ''),
    avance: nivelYAtributos(objetos[receta.objeto]) || `Con ${ingredientes}`,
    dato: `${porcentaje(receta.exito)} de éxito`,
    cuerpo: cuerpoReceta(receta),
    abierto,
  });
}

function desplegableLibro(nombre, recetas, abierto) {
  const libro = libros[nombre];
  const { descripcion } = objetos[nombre];
  return desplegable({
    titulo: nombre,
    avance: resumenOrigenLibro(nombre),
    dato: plural(recetas.length, 'receta', 'recetas'),
    abierto,
    cuerpo: `
      ${libro.fueraDeLaWiki ? AVISO_CODIGO_ORIGINAL : ''}
      ${descripcion ? `<p>${seguro(descripcion)}</p>` : ''}
      <p class="tenue">
        ${listaOrigen(nombre)}<br>
        Leerlo cuesta ${numero(libro.energia)} de energía.
      </p>
      ${recetas.map((receta) => desplegableReceta(receta, abierto)).join('')}`,
  });
}

function mostrarLibros() {
  const texto = simplificar($('filtrar-libros').value);
  const contiene = (nombre) => simplificar(nombre).includes(texto);
  const recetaCoincide = (receta) =>
    contiene(receta.objeto) || receta.ingredientes.some(({ objeto }) => contiene(objeto));

  const visibles = Object.keys(libros)
    .filter((nombre) => TIPOS_LIBRO[tipoLibro](libros[nombre], nombre))
    .filter((nombre) => contiene(nombre) || libros[nombre].recetas.some(recetaCoincide))
    .map((nombre) => ({
      nombre,
      nivel: nivelLibro(nombre),
      // Si coincide el libro se ven todas sus recetas; si no, solo las que coinciden.
      recetas: contiene(nombre)
        ? libros[nombre].recetas
        : libros[nombre].recetas.filter(recetaCoincide),
    }))
    .sort((a, b) => {
      if (a.nivel !== b.nivel) return a.nivel < b.nivel ? -1 : 1;
      return (objetos[a.nombre].valor ?? 0) - (objetos[b.nombre].valor ?? 0);
    });

  const pocosResultados = Boolean(texto) && visibles.length < 6;
  const filtrando = Boolean(texto) || tipoLibro !== 'Todos';

  const tramos = TRAMOS.map(({ titulo, desde, hasta }, i) => {
    const delTramo = visibles.filter(({ nivel }) => nivel >= desde && nivel <= hasta);
    if (!delTramo.length) return '';
    return desplegable({
      titulo,
      avance: delTramo.map(({ nombre }) => nombre).join(', '),
      dato: plural(delTramo.length, 'libro', 'libros'),
      cuerpo: delTramo
        .map(({ nombre, recetas }) => desplegableLibro(nombre, recetas, pocosResultados))
        .join(''),
      abierto: filtrando || i === 0,
      grupo: true,
    });
  });

  $('lista-libros').innerHTML =
    tramos.join('') || '<p>Ningún libro coincide. Prueba con otro nombre o quita el filtro.</p>';
}

function prepararLibros() {
  const botones = Object.keys(TIPOS_LIBRO).map((tipo) => {
    const boton = document.createElement('button');
    boton.textContent = tipo;
    boton.addEventListener('click', () => {
      tipoLibro = tipo;
      marcarTipo();
      mostrarLibros();
    });
    return boton;
  });

  const marcarTipo = () => {
    for (const boton of botones) {
      const activo = boton.textContent === tipoLibro;
      boton.classList.toggle('activo', activo);
      boton.setAttribute('aria-pressed', activo);
    }
  };

  $('tipos-libro').append(...botones);
  marcarTipo();
  $('filtrar-libros').addEventListener('input', mostrarLibros);
  mostrarLibros();
}

/* ---------- 9. Mascotas, conjuntos y vasallos ---------- */

function desplegableMascota(nombre) {
  const { mascota, descripcion } = objetos[nombre];
  return desplegable({
    titulo: nombre,
    avance: origenCompleto(nombre)[0],
    dato: `${mascota.ataque} atq • ${mascota.proteccion} prot • ${mascota.vida} vida`,
    cuerpo: `
      ${descripcion ? `<p>${seguro(descripcion)}</p>` : ''}
      <p class="tenue">
        ${listaOrigen(nombre)}<br>
        Nivel máximo: ${mascota.nivelMaximo}. Come:
      </p>
      ${fichas(mascota.come)}`,
  });
}

function mostrarMascotas() {
  const fuerza = ({ mascota }) => mascota.ataque + mascota.proteccion;
  const todas = Object.keys(objetos)
    .filter((nombre) => objetos[nombre].mascota)
    .sort(
      (a, b) =>
        fuerza(objetos[b]) - fuerza(objetos[a]) ||
        objetos[b].mascota.vida - objetos[a].mascota.vida
    );

  const esPollo = (nombre) => nombre.startsWith('Pollo');
  const sinOrigen = (nombre) => origenDe(nombre).otro === SIN_ORIGEN;
  const grupos = [
    ['Se pueden conseguir', (nombre) => !esPollo(nombre) && !sinOrigen(nombre)],
    ['Pollos (con 5 distintos ganas el Trofeo: Pollo de oro)', esPollo],
    ['Solo en eventos, cofres o trueques', (nombre) => !esPollo(nombre) && sinOrigen(nombre)],
  ];

  $('lista-mascotas').innerHTML = grupos
    .map(([titulo, condicion], i) => {
      const nombres = todas.filter(condicion);
      return desplegable({
        titulo,
        avance: nombres.join(', '),
        dato: nombres.length,
        cuerpo: nombres.map(desplegableMascota).join(''),
        abierto: i === 0,
        grupo: true,
      });
    })
    .join('');
}

function mostrarConjuntos() {
  const nivelMinimo = (nombre) =>
    Math.min(...conjuntos[nombre].piezas.map((pieza) => objetos[pieza].nivel || 1));

  $('lista-conjuntos').innerHTML = Object.keys(conjuntos)
    .sort((a, b) => nivelMinimo(a) - nivelMinimo(b))
    .map((nombre) =>
      desplegable({
        titulo: nombre,
        avance: conjuntos[nombre].bonus[0],
        dato: `Desde el nivel ${nivelMinimo(nombre)}`,
        cuerpo: cuerpoConjunto(nombre),
      })
    )
    .join('');
}

function cuerpoVasallo(vasallo) {
  const { zona, nivel1, nivel10 } = vasallo;
  const recursos = Object.keys(objetos).filter((nombre) =>
    origenDe(nombre).vasallos?.includes(zona)
  );
  const otras = ({ otrasMin, otrasMax }) => `${otrasMin}–${otrasMax} %`;

  return `
    <p>${seguro(vasallo.frase)} ${seguro(vasallo.consejo)}</p>
    <ul>
      <li>Zona: ${seguro(zona)}, ${vasallo.minutos} minutos y ${vasallo.vigor} de vigor por misión</li>
      <li>Ventaja: ${seguro(vasallo.ventaja)}</li>
      <li>${seguro(vasallo.detalleVigor)}</li>
      <li>Éxito en su zona: ${nivel1.suZona} % al nivel 1 y ${nivel10.suZona} % al nivel 10</li>
      <li>Éxito en las otras: ${otras(nivel1)} al nivel 1 y ${otras(nivel10)} al nivel 10</li>
      <li>Recursos raros en su zona: +${nivel1.raros} % al nivel 1 y +${nivel10.raros} % al 10</li>
    </ul>
    <h4>Arma de su zona, nivel ${vasallo.nivelArma}</h4>
    ${fichas([vasallo.arma])}
    <h4>Recursos de ${seguro(zona)}</h4>
    ${fichas(recursos)}`;
}

function mostrarVasallos() {
  $('lista-vasallos').innerHTML = Object.entries(vasallos)
    .map(([nombre, vasallo], i) =>
      desplegable({
        titulo: `${nombre}, ${vasallo.oficio}`,
        avance: vasallo.ventaja,
        dato: vasallo.zona,
        cuerpo: cuerpoVasallo(vasallo),
        abierto: i === 0,
      })
    )
    .join('');
}

/* ---------- 10. Navegación y arranque ---------- */

/** Abre la sección que indica la dirección, por ejemplo index.html#libros */
function abrirSeccionDeLaDireccion() {
  const seccion = $(window.location.hash.slice(1));
  if (!seccion?.matches('.seccion')) return;
  seccion.open = true;
  seccion.scrollIntoView();
}

function prepararNavegacion() {
  const enlaces = document.querySelectorAll('nav a');

  enlaces.forEach((enlace) => {
    enlace.addEventListener('click', () => {
      $(enlace.hash.slice(1)).open = true;
    });
  });

  // Marca en el menú la sección que se está viendo.
  const observador = new IntersectionObserver(
    (entradas) => {
      const visible = entradas.find((entrada) => entrada.isIntersecting);
      if (!visible) return;
      enlaces.forEach((enlace) => {
        enlace.classList.toggle('activo', enlace.hash === `#${visible.target.id}`);
      });
    },
    { rootMargin: '-20% 0px -70%' }
  );
  document.querySelectorAll('.seccion').forEach((seccion) => observador.observe(seccion));

  window.addEventListener('hashchange', abrirSeccionDeLaDireccion);
}

prepararPlano();
prepararNiveles();
prepararLibros();
mostrarMascotas();
mostrarConjuntos();
mostrarVasallos();
prepararNavegacion();

elegirMapa('Bosques de Lifo');
elegirNivel(leerNivelGuardado());
abrirSeccionDeLaDireccion();
