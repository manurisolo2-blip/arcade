/**
 * Registro visual "La máquina real" (STAGE 01).
 * Para cargar tus fotos reales sin errores 404:
 *   1. Copiá tus imágenes en ./assets/fotos/ (ej: ./assets/fotos/gabinete.jpg)
 *   2. Reemplazá `src: null` por la ruta relativa correspondiente en cada objeto.
 */
export const REAL_MACHINE_PHOTOS = [
  {
    id: 'gabinete',
    code: 'CAM 01 · CARCASA',
    title: 'Gabinete de cartón pintado',
    caption: 'Estructura negra mate pintada a mano con detalles arcade en colores neón.',
    hintPath: 'assets/fotos/gabinete.jpg',
    src: null,
    alt: 'Gabinete físico de cartón pintado de negro con la matriz LED de 8 por 32 encendida',
    icon: 'cabinet'
  },
  {
    id: 'electronica',
    code: 'CAM 02 · INTERIOR',
    title: 'Cableado ESP32 y MAX7219',
    caption: 'Conexión del microcontrolador ESP32 con las cuatro matrices LED apiladas.',
    hintPath: 'assets/fotos/cableado.jpg',
    src: null,
    alt: 'Placa ESP32 cableada hacia los cuatro módulos LED MAX7219 dentro del gabinete',
    icon: 'chip'
  },
  {
    id: 'partida',
    code: 'CAM 03 · EN USO',
    title: 'Partida con el joystick',
    caption: 'Control analógico directo de dos ejes para jugar Tetris y Space Invaders.',
    hintPath: 'assets/fotos/jugando.jpg',
    src: null,
    alt: 'Jugador usando el joystick analógico mientras corre una partida en la matriz LED',
    icon: 'joystick'
  }
];

function createPixelIcon(kind) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 12 12');
  svg.setAttribute('class', 'testcard-icon');
  svg.setAttribute('aria-hidden', 'true');

  const rect = (x, y, w, h, fill) => {
    const r = document.createElementNS(ns, 'rect');
    r.setAttribute('x', String(x));
    r.setAttribute('y', String(y));
    r.setAttribute('width', String(w));
    r.setAttribute('height', String(h));
    r.setAttribute('fill', fill);
    svg.appendChild(r);
  };

  if (kind === 'cabinet') {
    rect(3, 1, 6, 10, '#FF2E93');
    rect(4, 2, 4, 4, '#07030D');
    rect(5, 3, 2, 2, '#FFF8D6');
    rect(4, 7, 4, 2, '#FFD23F');
  } else if (kind === 'chip') {
    rect(3, 3, 6, 6, '#00F0FF');
    rect(4, 4, 4, 4, '#1C082E');
    rect(1, 4, 2, 1, '#FFD23F');
    rect(1, 7, 2, 1, '#FFD23F');
    rect(9, 4, 2, 1, '#FFD23F');
    rect(9, 7, 2, 1, '#FFD23F');
  } else {
    rect(2, 8, 8, 2, '#5CFF7A');
    rect(5, 4, 2, 4, '#D4B4E8');
    rect(4, 1, 4, 4, '#FF2E93');
  }
  return svg;
}

export function renderRealPhotos() {
  const container = document.getElementById('real-monitors');
  if (!container) return;
  container.textContent = '';

  REAL_MACHINE_PHOTOS.forEach((slot) => {
    const fig = document.createElement('figure');
    fig.className = 'real-monitor';

    const screen = document.createElement('div');
    screen.className = 'real-monitor__screen';

    if (slot.src) {
      const img = document.createElement('img');
      img.className = 'real-monitor__img';
      img.src = slot.src;
      img.alt = slot.alt;
      img.loading = 'lazy';
      screen.appendChild(img);
    } else {
      const card = document.createElement('div');
      card.className = 'real-monitor__testcard';

      const bars = document.createElement('div');
      bars.className = 'testcard-bars';
      bars.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < 6; i++) bars.appendChild(document.createElement('span'));

      const body = document.createElement('div');
      body.className = 'testcard-body';
      body.appendChild(createPixelIcon(slot.icon));

      const code = document.createElement('span');
      code.className = 'testcard-code';
      code.textContent = `${slot.code} · FOTO LISTO (${slot.hintPath})`;

      body.appendChild(code);
      card.append(bars, body);
      screen.appendChild(card);
    }

    const cap = document.createElement('figcaption');
    cap.className = 'real-monitor__caption';

    const title = document.createElement('strong');
    title.textContent = slot.title;

    const desc = document.createElement('span');
    desc.textContent = slot.caption;

    cap.append(title, desc);
    fig.append(screen, cap);
    container.appendChild(fig);
  });
}
