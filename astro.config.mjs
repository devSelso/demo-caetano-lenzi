import { defineConfig } from 'astro/config';

// Demo de portfolio: noindex em toda pagina, sem sitemap (nada para indexar).
export default defineConfig({
  // Endereco previsto na Vercel; o Selso confirma o real depois de importar.
  site: 'https://demo-cirurgia-plastica.vercel.app',
  output: 'static',
  trailingSlash: 'never',
  // CSS sempre em arquivo e sem fonte em base64: a CSP (style-src/font-src 'self') bloquearia inline.
  build: { format: 'file', inlineStylesheets: 'never' },
  vite: { build: { assetsInlineLimit: 0 } },
});
