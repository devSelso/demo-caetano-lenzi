// Ponto de entrada: o conteúdo já está no HTML. Aqui só liga o menu e, depois do load, carrega 3D e animações.
const reduzir = matchMedia('(prefers-reduced-motion: reduce)').matches;
const conexao = (navigator as unknown as { connection?: { saveData?: boolean } }).connection;
const economia = !!conexao?.saveData;
const celular = matchMedia('(max-width: 899px)').matches || matchMedia('(pointer: coarse)').matches;
const quadro = new URLSearchParams(location.search).has('quadro');

// Menu do celular
const btn = document.querySelector<HTMLButtonElement>('[data-menu]');
const painel = document.getElementById('menu-m');
if (btn && painel) {
  const fechar = () => { btn.setAttribute('aria-expanded', 'false'); painel.hidden = true; };
  btn.addEventListener('click', () => {
    const abrir = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', String(abrir));
    painel.hidden = !abrir;
  });
  painel.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('a')) fechar(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') fechar(); });
}

const cena = document.getElementById('cena');
const img = document.getElementById('cena-fallback') as HTMLImageElement | null;

// Sem WebGL, economia de dados ou movimento reduzido: aparece o quadro do herói, parado.
function quadroEstatico() {
  if (!img || !cena) return;
  img.src = '/fita-hero.webp';
  img.hidden = false;
  img.classList.add('cena__img--on');
  cena.classList.add('cena--estatica');
}

function quandoOcioso(fn: () => void) {
  const rodar = () => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 200));
  if (document.readyState === 'complete') rodar();
  else addEventListener('load', rodar, { once: true });
}

if (quadro) {
  document.documentElement.classList.add('quadro');
  import('./scene').then(({ iniciarCena, webglOk }) => {
    if (!webglOk()) return;
    iniciarCena({ canvas: document.getElementById('cena-canvas') as HTMLCanvasElement, mobile: false, quadro: true });
    cena?.classList.add('cena--on');
    (window as unknown as { __quadroPronto: boolean }).__quadroPronto = true;
  });
} else {
  quandoOcioso(async () => {
    if (reduzir || economia) {
      quadroEstatico();
    } else {
      const { iniciarCena, webglOk } = await import('./scene');
      if (!webglOk()) quadroEstatico();
      else {
        try {
          iniciarCena({ canvas: document.getElementById('cena-canvas') as HTMLCanvasElement, mobile: celular, quadro: false });
          requestAnimationFrame(() => cena?.classList.add('cena--on'));
        } catch { quadroEstatico(); }
      }
    }
    if (!reduzir) {
      const { iniciarAnimacoes } = await import('./anim');
      iniciarAnimacoes({ celular });
    }
  });
}
