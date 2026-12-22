// Animações de rolagem e interação (GSAP + ScrollTrigger + SplitText, Lenis). Ritmo lento e elegante.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';

export function iniciarAnimacoes({ celular }: { celular: boolean }) {
  gsap.registerPlugin(ScrollTrigger, SplitText);
  const fino = matchMedia('(hover: hover) and (pointer: fine)').matches;

  // Rolagem suave só no desktop
  if (!celular) {
    const lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) => {
      a.addEventListener('click', (e) => {
        const alvo = document.querySelector(a.getAttribute('href')!);
        if (!alvo) return;
        e.preventDefault();
        lenis.scrollTo(alvo as HTMLElement, { offset: -68, duration: 1.6 });
        // o preventDefault tira o foco nativo: move o foco para o alvo (skip link e menu, WCAG 2.4.1)
        (alvo as HTMLElement).setAttribute('tabindex', '-1');
        (alvo as HTMLElement).focus({ preventScroll: true });
      });
    });
  }

  // Títulos serifados: revelados por linha, com máscara
  const entrada = (el: Element) => ({ trigger: el, start: 'top 86%', once: true });
  // SplitText só quando o título está perto da tela (evita trabalho todo de uma vez na carga)
  const dividir = (el: HTMLElement) => {
      SplitText.create(el, {
        type: 'lines', mask: 'lines', autoSplit: true,
        onSplit: (self) =>
          gsap.from(self.lines, {
            yPercent: celular ? 0 : 115, opacity: celular ? 0 : 1,
            duration: celular ? 0.2 : 1.25, ease: 'power3.out', stagger: 0.14,
            scrollTrigger: entrada(el),
          }),
      });
  };
  document.fonts.ready.then(() => {
    const io = new IntersectionObserver((es) => {
      es.forEach((e) => {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        dividir(e.target as HTMLElement);
      });
    }, { rootMargin: '600px 0px' });
    document.querySelectorAll<HTMLElement>('[data-linhas]').forEach((el) => io.observe(el));
  });

  // Rótulos numerados e blocos: surgem devagar
  document.querySelectorAll('.num').forEach((el) => {
    gsap.from(el, { opacity: 0, x: celular ? 0 : -24, duration: celular ? 0.2 : 1, ease: 'power2.out', scrollTrigger: entrada(el) });
  });
  const grupos = new Map<Element, Element[]>();
  document.querySelectorAll('[data-rev]').forEach((el) => {
    const pai = el.parentElement!;
    grupos.set(pai, [...(grupos.get(pai) ?? []), el]);
  });
  grupos.forEach((els, pai) => {
    gsap.from(els, {
      opacity: 0, y: celular ? 0 : 36, duration: celular ? 0.2 : 1.1, ease: 'power3.out', stagger: celular ? 0 : 0.12,
      scrollTrigger: { trigger: pai, start: 'top 86%', once: true },
    });
  });

  if (!fino) return;

  // Botão magnético
  document.querySelectorAll<HTMLElement>('[data-magnetic]').forEach((b) => {
    const qx = gsap.quickTo(b, 'x', { duration: 0.6, ease: 'power3.out' });
    const qy = gsap.quickTo(b, 'y', { duration: 0.6, ease: 'power3.out' });
    b.addEventListener('pointermove', (e) => {
      const r = b.getBoundingClientRect();
      qx((e.clientX - (r.left + r.width / 2)) * 0.28);
      qy((e.clientY - (r.top + r.height / 2)) * 0.4);
    });
    b.addEventListener('pointerleave', () => { qx(0); qy(0); });
  });

  // Cursor: ponto que vira anel com "Agendar" sobre os botões do WhatsApp
  const cur = document.getElementById('cursor');
  if (cur) {
    document.documentElement.classList.add('tem-cursor');
    gsap.set(cur, { xPercent: -50, yPercent: -50 });
    const mx = gsap.quickTo(cur, 'x', { duration: 0.35, ease: 'power3.out' });
    const my = gsap.quickTo(cur, 'y', { duration: 0.35, ease: 'power3.out' });
    addEventListener('pointermove', (e) => {
      cur.classList.add('cursor--vis');
      mx(e.clientX); my(e.clientY);
    }, { passive: true });
    document.addEventListener('pointerleave', () => cur.classList.remove('cursor--vis'));
    document.querySelectorAll('[data-wa-click]').forEach((a) => {
      a.addEventListener('pointerenter', () => cur.classList.add('cursor--cta'));
      a.addEventListener('pointerleave', () => cur.classList.remove('cursor--cta'));
    });
  }
}
