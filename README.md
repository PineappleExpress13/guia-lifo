# Guía de Lifo

Guía interactiva de [Lifo Project](https://lifoproject.com/), hecha por fans y no oficial.

- **Plano de mapas:** cómo se llega a cada mapa, sus criaturas y lo que se encuentra.
- **Niveles:** qué se abre en cada uno.
- **Libros y recetas:** ingredientes, éxito y de dónde sale cada cosa.
- **Mascotas, conjuntos y vasallos.**

## Cómo verla

Descarga la carpeta y abre `index.html` en el navegador. No hay que instalar ni compilar nada.

## Archivos

| Archivo | Qué es |
|---|---|
| `index.html` | La estructura de la página |
| `estilos.css` | El diseño y las animaciones |
| `guia.js` | El código que dibuja la guía, comentado y sin librerías |
| `datos.js` | Los datos del juego, un objeto por línea |

## Seguridad

- No usa librerías externas, cookies ni analíticas, y no pide ningún dato.
- `index.html` lleva una política de seguridad (CSP) que solo deja cargar los archivos de esta
  carpeta y la tipografía Overpass de Google Fonts. El navegador bloquea cualquier otra conexión.
- Lo único que guarda, en tu propio navegador, es el último nivel elegido en el deslizador.

Para no depender de Google Fonts, borra su `<link>` en `index.html`: se usará una letra del sistema.

## Datos

Salen de la wiki de la beta, leída el 26 de diciembre de 2026. El juego está en desarrollo y pueden
cambiar. Para corregir algo basta con editar su línea en `datos.js`.

Los libros Sagrada escritura y Apocalipsis, y las recetas de los mapas Limbo y Purgatorio, no salen
en la wiki: vienen del código abierto [LifoSource](https://github.com/lquesada/LifoSource) y van
marcados con `fueraDeLaWiki`.

La experiencia por nivel está deducida de la clasificación y no es un dato oficial.

El código se ha escrito con ayuda de una IA (Claude).
