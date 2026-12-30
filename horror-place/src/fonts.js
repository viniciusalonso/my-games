// Letras de mão. As texturas são pintadas uma vez só, então as fontes precisam estar prontas antes delas.
import '@fontsource/playwrite-br/400.css';
import '@fontsource/homemade-apple/400.css';
import '@fontsource/cedarville-cursive/400.css';
import '@fontsource/la-belle-aurore/400.css';

export const HANDS = { escola: 'Playwrite BR', crianca: 'Playwrite BR', pressa: 'Homemade Apple', professora: 'Cedarville Cursive', antiga: 'La Belle Aurore' };

// Se uma fonte falhar ou demorar, o jogo abre com a cursiva do sistema.
await Promise.race([
  Promise.allSettled(Object.values(HANDS).map((f) => document.fonts.load(`20px "${f}"`, 'ação'))),
  new Promise((r) => setTimeout(r, 4000)),
]);
