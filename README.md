# Lenzi Cirurgia Plástica (modelo de landing page da Splash)

Landing page em Astro com cena 3D em Three.js. CRM-RS 106912 e RQE 73558 (inventados), WhatsApp da Splash e `noindex`.

Retrato do médico (gerado por IA): `public/medico-retrato.webp` (800x1000) e `public/medico-retrato-sm.webp` (480x600). Se faltarem, a seção mostra o monograma "CL".

    npm install
    npm run dev       # http://127.0.0.1:4331
    npm run build && npm run preview

- `src/scripts/scene.ts`: fita 3D (carregada por import dinâmico depois do `load`).
- `src/scripts/anim.ts`: GSAP, ScrollTrigger, SplitText, Lenis, cursor e botão magnético.
- `public/fita-hero.webp`: quadro do herói. Aparece na hora como pôster, depois a cena 3D entra por cima; é também a versão final sem WebGL, com economia de dados ou movimento reduzido. Para regenerar, abra `/?quadro` em 1200x1200 com fundo transparente e exporte.
- `public/ambiente.hdr`: ambiente de reflexo pré-gerado (`node scripts/gerar-ambiente.mjs`).
- Licenças: Three.js, Lenis (MIT); GSAP (licença gratuita da GSAP, inclui SplitText); Instrument Serif e Hanken Grotesk (OFL).
