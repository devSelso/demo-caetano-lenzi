// Ponto de entrada: o conteúdo já está no HTML. Aqui só liga o menu e, depois do load, carrega 3D e animações.
const reduzir = matchMedia('(prefers-reduced-motion: reduce)').matches;
const conexao = (navigator as unknown as { connection?: { saveData?: boolean } }).connection;
const economia = !!conexao?.saveData;
// "celular" = tela estreita ou toque (sem mouse): cena simplificada e sem Lenis
const celular = matchMedia('(max-width: 899px)').matches || matchMedia('(pointer: coarse)').matches || matchMedia('(hover: none)').matches;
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

// Retrato do médico: sem arquivo, remove a imagem e mantém o monograma
document.querySelectorAll<HTMLImageElement>('[data-retrato]').forEach((im) => {
  const tirar = () => im.closest('picture')?.remove();
  im.addEventListener('error', tirar, { once: true });
  if (im.complete && im.naturalWidth === 0 && im.currentSrc) tirar();
});

const cena = document.getElementById('cena');
const img = document.getElementById('cena-fallback') as HTMLImageElement | null;
if (celular) cena?.classList.add('cena--m');

function webglOk() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

// Quadro do herói parado: serve de pôster enquanto a cena 3D monta e de versão final sem WebGL,
// com economia de dados ou com movimento reduzido.
function mostrarQuadro(final: boolean) {
  if (!img || !cena) return;
  cena.classList.add(final ? 'cena--estatica' : 'cena--poster');
}

function quandoOcioso(fn: () => void) {
  const rodar = () => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 200));
  if (document.readyState === 'complete') rodar();
  else addEventListener('load', rodar, { once: true });
}

// A cena 3D é o trabalho mais pesado da página: só monta na primeira interação ou, no máximo, depois de ms.
function quandoInteragir(fn: () => void, ms: number) {
  const eventos = ['pointermove', 'pointerdown', 'touchstart', 'scroll', 'keydown'];
  let feito = false;
  const ir = () => {
    if (feito) return;
    feito = true;
    clearTimeout(t);
    eventos.forEach((e) => removeEventListener(e, ir));
    fn();
  };
  const t = setTimeout(ir, ms);
  eventos.forEach((e) => addEventListener(e, ir, { passive: true }));
}

if (quadro) {
  document.documentElement.classList.add('quadro');
  import('./scene').then(async ({ iniciarCena }) => {
    if (!webglOk()) return;
    await iniciarCena({ canvas: document.getElementById('cena-canvas') as HTMLCanvasElement, mobile: false, quadro: true });
    cena?.classList.add('cena--on');
    (window as unknown as { __quadroPronto: boolean }).__quadroPronto = true;
  });
} else {
  quandoOcioso(() => {
    if (!reduzir) import('./anim').then((m) => m.iniciarAnimacoes({ celular }));
    if (reduzir || economia || !('WebGLRenderingContext' in window)) { mostrarQuadro(true); return; }
    mostrarQuadro(false);
    quandoInteragir(async () => {
      try {
        const { iniciarCena } = await import('./scene');
        await iniciarCena({ canvas: document.getElementById('cena-canvas') as HTMLCanvasElement, mobile: celular, quadro: false });
        requestAnimationFrame(() => requestAnimationFrame(() => cena?.classList.add('cena--on')));
      } catch { mostrarQuadro(true); }
    }, 3500);
  });
}
