import { defineConfig } from 'astro/config';

// Demo de portfolio: noindex em toda pagina, sem sitemap (nada para indexar).
export default defineConfig({
  output: 'static',
  trailingSlash: 'never',
  // CSS sempre em arquivo e sem fonte em base64: a CSP (style-src/font-src 'self') bloquearia inline.
  build: { format: 'file', inlineStylesheets: 'never' },
  // legalComments: a licença do GSAP exige manter os avisos de copyright no bundle
  vite: { build: { assetsInlineLimit: 0, rolldownOptions: { output: { comments: { legal: true } } } } },
});
