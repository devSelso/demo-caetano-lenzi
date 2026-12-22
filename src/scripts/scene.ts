// Cena 3D do herói: fita contínua (Möbius com 3 meias-voltas) em material físico.
// Carregada por import dinâmico depois do conteúdo. Regras da Vera (06-revisao-cfm.md, P8/P9):
//  - o estado depende só da posição de rolagem (reversível) e termina igual ao do herói;
//  - nenhuma forma de corpo: fita abstrata, simétrica, sem estado "resolvido";
//  - o reflexo terracota é fixo no ambiente: não pulsa e não pisca (só gira com o mouse).
// Desempenho: a fita é deformada no vertex shader (uniform uOpen), com a geometria fixa; o ambiente vem de
// public/ambiente.hdr (scripts/gerar-ambiente.mjs); a montagem é dividida em quadros e o laço de render para
// quando a cena está coberta.
import {
  ACESFilmicToneMapping, AmbientLight, BufferAttribute, BufferGeometry, Color, DoubleSide, EquirectangularReflectionMapping,
  Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, PMREMGenerator, PerspectiveCamera, PointLight,
  Scene, SRGBColorSpace, WebGLRenderer,
} from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

type Estado = { x: number; y: number; s: number; rot: number; open: number; a: number };
export interface OpcoesCena { canvas: HTMLCanvasElement; mobile: boolean; quadro: boolean; }

const PI = Math.PI;

// Estados por seção. Início e fim são idênticos (a fita retorna ao estado do herói).
function estados(mobile: boolean): { id: string; e: Estado }[] {
  const h: Estado = mobile
    ? { x: 0, y: 0.5, s: 0.74, rot: 0, open: 0, a: 1 }
    : { x: 0.5, y: 0, s: 0.92, rot: 0, open: 0, a: 1 };
  const lado = mobile ? 0 : 0.5;
  const topo = mobile ? 0.5 : 0;
  const fim: Estado = { ...h, rot: 4 * PI, a: mobile ? 0.45 : 1 };
  return [
    { id: 'inicio', e: h },
    { id: 'abordagem', e: { x: lado, y: topo, s: mobile ? 0.8 : 1.12, rot: 0.8 * PI, open: 0.7, a: mobile ? 0.14 : 0.4 } },
    { id: 'procedimentos', e: { x: lado, y: topo, s: mobile ? 0.9 : 1.4, rot: 1.6 * PI, open: 1, a: mobile ? 0.1 : 0.24 } },
    { id: 'consulta', e: { x: lado, y: topo, s: 1, rot: 2.4 * PI, open: 0.5, a: 0 } },
    { id: 'medico', e: { x: mobile ? 0 : 0.55, y: topo, s: mobile ? 0.8 : 1.05, rot: 3.2 * PI, open: 0.35, a: mobile ? 0.12 : 0.5 } },
    { id: 'duvidas', e: { x: lado, y: topo, s: 1, rot: 3.5 * PI, open: 0.2, a: 0 } },
    // só reaparece quando o bloco final ocupa a tela (sem pedaço de forma cortado abaixo de "Onde fica")
    { id: 'agendar-topo', e: { x: lado, y: topo, s: 1, rot: 3.6 * PI, open: 0.2, a: 0 } },
    { id: 'agendar', e: fim },
  ];
}

// celular (sem clearcoat): gira o ambiente fixo para o reflexo terracota aparecer na pose do herói
const ENV_MOBILE = { x: 0, y: 1.6 };
const suave = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const proximoQuadro = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

// Superfície paramétrica da fita (3 meias-voltas), calculada na GPU. uOpen (0..1) muda raio, largura e ondulação.
const GLSL_FITA = /* glsl */ `
uniform float uOpen;
attribute vec2 aUV;
vec3 fita(float u, float v) {
  float R = 1.75 + 0.45 * uOpen;
  float w = 0.5 - 0.12 * uOpen;
  float phi = 1.5 * u;
  float onda = 0.1 * uOpen * sin(2.0 * u);
  float r = R + v * w * cos(phi);
  return vec3(r * cos(u), r * sin(u), v * w * sin(phi) + onda);
}
vec3 fitaN(float u, float v) {
  // derivadas analíticas (sem diferenças finitas)
  float R = 1.75 + 0.45 * uOpen;
  float w = 0.5 - 0.12 * uOpen;
  float phi = 1.5 * u;
  float r = R + v * w * cos(phi);
  float dr = -1.5 * v * w * sin(phi);
  vec3 du = vec3(dr * cos(u) - r * sin(u), dr * sin(u) + r * cos(u), 1.5 * v * w * cos(phi) + 0.2 * uOpen * cos(2.0 * u));
  vec3 dv = vec3(w * cos(phi) * cos(u), w * cos(phi) * sin(u), w * sin(phi));
  return normalize(cross(du, dv));
}
`;

// Malha fixa: só guarda (u, v) por vértice. A coluna final repete a inicial (fita não orientável), cada uma
// com a sua normal, como na versão em JavaScript.
function montarGeometria(su: number, sv: number) {
  const g = new BufferGeometry();
  const n = (su + 1) * (sv + 1);
  const uv = new Float32Array(n * 2);
  for (let i = 0; i <= su; i++) {
    for (let j = 0; j <= sv; j++) {
      const k = (i * (sv + 1) + j) * 2;
      uv[k] = (i / su) * 2 * PI;
      uv[k + 1] = (j / sv) * 2 - 1;
    }
  }
  g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(n * 3), 3)); // vazio: sem ele o three usa sombreamento chapado
  g.setAttribute('aUV', new BufferAttribute(uv, 2));
  const idx = new Uint16Array(su * sv * 6);
  let q = 0;
  for (let i = 0; i < su; i++) {
    for (let j = 0; j < sv; j++) {
      const a = i * (sv + 1) + j, b = a + 1, c = a + sv + 1, d = c + 1;
      idx.set([a, c, b, b, c, d], q);
      q += 6;
    }
  }
  g.setIndex(new BufferAttribute(idx, 1));
  return g;
}

export async function iniciarCena(op: OpcoesCena) {
  // Testa o suporte antes de criar o renderer: sem WebGL, falha em silêncio (o three imprime 3 erros no console)
  // e o main.ts mantém o pôster. O contexto criado aqui é o mesmo que o renderer usa.
  const attrs = { antialias: !op.mobile, alpha: true, powerPreference: op.mobile ? 'default' : 'high-performance' } as const;
  const gl = (op.canvas.getContext('webgl2', attrs) ?? op.canvas.getContext('webgl', attrs)) as WebGLRenderingContext | null;
  if (!gl) throw new Error('sem-webgl');
  const renderer = new WebGLRenderer({ canvas: op.canvas, context: gl, ...attrs });
  try {
    return await montar(renderer, op);
  } catch (e) {
    // falha no HDR ou nos shaders: libera o renderer e o contexto WebGL antes de cair no pôster
    renderer.dispose();
    renderer.forceContextLoss();
    throw e;
  }
}

async function montar(renderer: WebGLRenderer, { canvas, mobile, quadro }: OpcoesCena) {
  // Quadro 1: malha e material (barato)
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);
  const dprMax = mobile ? 1.25 : 2;

  const scene = new Scene();
  const camera = new PerspectiveCamera(32, 1, 0.1, 50);
  camera.position.set(0, 0, 9);

  const su = mobile ? 96 : 240, sv = mobile ? 8 : 20;
  const geo = montarGeometria(su, sv);
  const mat = mobile
    ? new MeshStandardMaterial({ color: new Color('#4a4e54'), metalness: 1, roughness: 0.2, envMapIntensity: 2.4, side: DoubleSide })
    : new MeshPhysicalMaterial({
        color: new Color('#3a3d42'), metalness: 1, roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.06,
        envMapIntensity: 1.7, side: DoubleSide,
      });
  const uOpen = { value: 0 };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uOpen = uOpen;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${GLSL_FITA}`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = fitaN(aUV.x, aUV.y);')
      .replace('#include <begin_vertex>', 'vec3 transformed = fita(aUV.x, aUV.y);');
  };
  const fita = new Mesh(geo, mat);
  fita.frustumCulled = false;
  const grupo = new Group();
  grupo.add(fita);
  scene.add(grupo);
  scene.add(new AmbientLight('#EFEBE4', 0.15));
  const luz = new PointLight('#EFEBE4', 38, 0, 2);
  luz.position.set(2, 2, 5);
  scene.add(luz);

  // Quadro 2: ambiente pré-gerado (256x128) e shaders compilados sem travar a thread
  const amb = await new HDRLoader().loadAsync('/ambiente.hdr');
  amb.mapping = EquirectangularReflectionMapping;
  await proximoQuadro();
  const pm = new PMREMGenerator(renderer);
  scene.environment = pm.fromEquirectangular(amb).texture;
  scene.environmentIntensity = 1;
  amb.dispose();
  pm.dispose();
  await proximoQuadro();
  await renderer.compileAsync(scene, camera);

  // estado atual (suavizado) e alvo (vindo da rolagem)
  let alvo: Estado = estados(mobile)[0].e;
  const atual: Estado = { ...alvo };
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  let largura = 0, altura = 0, opAtual = -1;
  let paradas: { y: number; e: Estado }[] = [];

  function medir() {
    const ve = window.innerWidth, vh = window.innerHeight;
    if (ve !== largura || Math.abs(vh - altura) > 140 || !largura) {
      largura = ve; altura = vh;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprMax));
      renderer.setSize(canvas.parentElement!.clientWidth, canvas.parentElement!.clientHeight, false);
      camera.aspect = canvas.clientWidth / canvas.clientHeight;
      camera.updateProjectionMatrix();
    }
    paradas = estados(mobile).map(({ id, e }) => {
      const el = document.getElementById(id === 'agendar-topo' ? 'agendar' : id);
      if (!el) return { y: 0, e };
      const r = el.getBoundingClientRect();
      const topo = r.top + window.scrollY;
      const y = id === 'inicio' ? 0 : id === 'agendar-topo' ? topo : id === 'agendar' ? topo + r.height - altura : topo + r.height / 2 - altura / 2;
      return { y: Math.max(0, y), e };
    });
    for (let i = 1; i < paradas.length; i++) paradas[i].y = Math.max(paradas[i].y, paradas[i - 1].y + 1);
  }

  function alvoDaRolagem(y: number): Estado {
    if (y <= paradas[0].y) return paradas[0].e;
    const ult = paradas[paradas.length - 1];
    if (y >= ult.y) return ult.e;
    let i = 0;
    while (i < paradas.length - 2 && y > paradas[i + 1].y) i++;
    const a = paradas[i], b = paradas[i + 1];
    const t = suave((y - a.y) / (b.y - a.y));
    const o = {} as Estado;
    (Object.keys(a.e) as (keyof Estado)[]).forEach((k) => (o[k] = mix(a.e[k], b.e[k], t)));
    return o;
  }

  function aplicar(t: number) {
    const alt = 2 * 9 * Math.tan((32 / 2) * (PI / 180));
    const larg = alt * camera.aspect;
    const ajuste = Math.min(1, larg / 4.9);
    grupo.scale.setScalar(atual.s * ajuste);
    grupo.position.set((atual.x * larg) / 2, (atual.y * alt) / 2, 0);
    grupo.rotation.x = -0.85 + mouse.y * 0.3;
    grupo.rotation.y = mouse.x * 0.45;
    fita.rotation.z = t * 0.07 + atual.rot;
    luz.position.set(mouse.x * 5, -mouse.y * 4 + 1, 5);
    scene.environmentRotation.y = mouse.x * 0.5 + (mobile ? ENV_MOBILE.y : 0);
    scene.environmentRotation.x = mouse.y * 0.25 + (mobile ? ENV_MOBILE.x : 0);
    uOpen.value = atual.open;
    const op = Math.round(Math.max(0, Math.min(1, atual.a)) * 200) / 200;
    if (op !== opAtual) { opAtual = op; canvas.style.opacity = String(op); }
  }

  // modo quadro: renderiza o herói parado (gera /fita-hero.webp)
  if (quadro) {
    medir();
    Object.assign(atual, { x: 0, y: 0, s: 1, rot: 0, open: 0, a: 1 });
    aplicar(0);
    renderer.render(scene, camera);
    return { parar() {} };
  }

  medir();
  const ro = new ResizeObserver(() => { medir(); ativar(); });
  ro.observe(document.body);
  const onMouse = (ev: PointerEvent) => {
    if (ev.pointerType === 'touch') return;
    mouse.tx = (ev.clientX / window.innerWidth) * 2 - 1;
    mouse.ty = (ev.clientY / window.innerHeight) * 2 - 1;
    ativar();
  };
  addEventListener('pointermove', onMouse, { passive: true });
  addEventListener('scroll', ativar, { passive: true });
  const onVis = () => { if (!document.hidden) ativar(); };
  document.addEventListener('visibilitychange', onVis);

  const t0 = performance.now();
  const passo = mobile ? 1000 / 30 : 0; // celular: 30 quadros/s, com tolerância para o jitter do vsync
  let ultimo = t0, ultimoRender = 0, raf = 0, vivo = true;

  function ativar() {
    if (!vivo || raf || document.hidden) return;
    ultimo = performance.now();
    raf = requestAnimationFrame(laco);
  }

  function laco(now: number) {
    raf = 0;
    if (!vivo || document.hidden) return;
    const dt = Math.min(0.1, (now - ultimo) / 1000);
    ultimo = now;
    alvo = alvoDaRolagem(window.scrollY);
    const coberta = atual.a < 0.01 && alvo.a < 0.01;
    if (coberta) {
      // totalmente coberta por uma seção sólida: assenta no alvo e para o laço até a próxima rolagem
      Object.assign(atual, alvo);
      canvas.style.opacity = '0';
      opAtual = 0;
      return;
    }
    const k = 1 - Math.exp(-dt * 5);
    (Object.keys(alvo) as (keyof Estado)[]).forEach((c) => (atual[c] = mix(atual[c], alvo[c], k)));
    const km = 1 - Math.exp(-dt * 3);
    mouse.x = mix(mouse.x, mouse.tx, km);
    mouse.y = mix(mouse.y, mouse.ty, km);
    // sem mouse (celular): oscilação lenta automática
    if (mobile) { mouse.tx = Math.sin((now - t0) / 4200) * 0.5; mouse.ty = Math.cos((now - t0) / 5300) * 0.3; }
    if (!passo || now - ultimoRender >= passo - 4) {
      ultimoRender = now;
      aplicar((now - t0) / 1000);
      renderer.render(scene, camera);
    }
    raf = requestAnimationFrame(laco);
  }
  ativar();

  return {
    parar() {
      vivo = false; cancelAnimationFrame(raf); ro.disconnect();
      removeEventListener('pointermove', onMouse); removeEventListener('scroll', ativar);
      document.removeEventListener('visibilitychange', onVis); renderer.dispose();
    },
  };
}
