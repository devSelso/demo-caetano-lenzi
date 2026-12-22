# Lenzi Cirurgia Plástica (demo, projeto conceito)

Landing page em Astro com cena 3D em Three.js. Dados fictícios (CRM/RQE 00000). `noindex`.

    npm install
    npm run dev       # http://127.0.0.1:4331
    npm run build && npm run preview

- `src/scripts/scene.ts`: fita 3D (carregada por import dinâmico depois do `load`).
- `src/scripts/anim.ts`: GSAP, ScrollTrigger, SplitText, Lenis, cursor e botão magnético.
- `public/fita-hero.webp`: quadro do herói (sem WebGL, economia de dados ou movimento reduzido). Para regenerar, abra `/?quadro` em 1200x1200 com fundo transparente e exporte.
- Licenças: Three.js, Lenis (MIT); GSAP (licença gratuita da GSAP, inclui SplitText); Instrument Serif e Hanken Grotesk (OFL).
