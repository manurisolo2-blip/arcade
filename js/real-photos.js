/**
 * Registro visual "La máquina real" (STAGE 01).
 * Muestra las tres fotografías reales del gabinete terminado.
 */
export const REAL_MACHINE_PHOTOS = [
  {
    id: 'vista-tres-cuartos',
    src: './assets/fotos/finalizado-1.jpeg',
    title: 'Armado final · Tres cuartos',
    caption: 'Gabinete completo de cartón pintado de negro mate con las matrices LED y el joystick integrados.',
    alt: 'Vista en tres cuartos de la máquina arcade terminada en cartón pintado de negro con franjas de color, cuatro matrices LED y joystick'
  },
  {
    id: 'vista-frontal',
    src: './assets/fotos/finalizado-2.jpeg',
    title: 'Frente · Matriz 8×32 y joystick',
    caption: 'Las cuatro matrices de 8×8 apiladas en vertical sobre el panel negro y el control analógico en la base.',
    alt: 'Vista frontal del gabinete arcade terminado mostrando la columna vertical de cuatro matrices LED y el joystick en la base'
  },
  {
    id: 'vista-lateral',
    src: './assets/fotos/finalizado-3.jpeg',
    title: 'Perfil · Gabinete y pintura',
    caption: 'Silueta clásica de arcade con franjas geométricas pintadas a mano en blanco, rojo y verde oscuro.',
    alt: 'Vista de perfil del gabinete de cartón pintado de negro con líneas geométricas blancas, rojas y verdes'
  }
];

export function renderRealPhotos() {
  const container = document.getElementById('real-monitors');
  if (!container) return;
  container.textContent = '';

  REAL_MACHINE_PHOTOS.forEach((slot) => {
    const fig = document.createElement('figure');
    fig.className = 'real-monitor';

    const screen = document.createElement('div');
    screen.className = 'real-monitor__screen';

    const img = document.createElement('img');
    img.className = 'real-monitor__img';
    img.src = slot.src;
    img.alt = slot.alt;
    img.width = 900;
    img.height = 1600;
    img.loading = 'lazy';
    img.decoding = 'async';
    screen.appendChild(img);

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
