// Idioma do jogo: inglês por padrão, português como opção no menu.
// Cada texto fica no código nas duas línguas, lado a lado: T('português', 'english').
const KEY = 'horror-place-lang';
const saved = () => { try { return globalThis.localStorage?.getItem(KEY); } catch { return null; } };

export const lang = saved() === 'pt' ? 'pt' : 'en';
export const T = (pt, en) => (lang === 'pt' ? pt : en);

// Quadros, placas e bilhetes são pintados uma vez só, então trocar de idioma recarrega a página.
export function setLang(l) {
  try { localStorage.setItem(KEY, l); } catch { /* sem armazenamento: continua em inglês */ }
  location.reload();
}
// O index.html está em inglês; data-pt guarda a versão em português.
export function translatePage() {
  document.documentElement.lang = T('pt-BR', 'en');
  if (lang === 'pt') for (const el of document.querySelectorAll('[data-pt]')) el.textContent = el.dataset.pt;
}
