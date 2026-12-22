// Cena 3D do herói: fita contínua (Möbius com 3 meias-voltas) em material físico.
// Carregada por import dinâmico depois do conteúdo. Regras da Vera (06-revisao-cfm.md, P8/P9):
//  - o estado depende só da posição de rolagem (reversível) e termina igual ao do herói;
//  - nenhuma forma de corpo: fita abstrata, simétrica, sem estado "resolvido";
//  - o reflexo terracota é fixo no ambiente: não pulsa e não pisca (só gira com o mouse).
import {
  ACESFilmicToneMapping, AmbientLight, BackSide, BufferAttribute, BufferGeometry, Float32BufferAttribute, Color, DoubleSide, Group,
  Mesh, MeshBasicMaterial, MeshPhysicalMaterial, PMREMGenerator, PerspectiveCamera, PlaneGeometry, PointLight,
  Scene, SphereGeometry, SRGBColorSpace, WebGLRenderer,
} from 'three';

type Estado = { x: number; y: number; s: number; rot: number; open: number; a: number };
export interface OpcoesCena { canvas: HTMLCanvasElement; mobile: boolean; quadro: boolean; }

const PI = Math.PI;
const TWIST = 3; // meias-voltas (ímpar = fita de Möbius)

// Estados por seção. Início e fim são idênticos (a fita retorna ao estado do herói).
function estados(mobile: boolean): { id: string; e: Estado }[] {
  const h: Estado = mobile
    ? { x: 0, y: 0.5, s: 0.74, rot: 0, open: 0, a: 1 }
    : { x: 0.5, y: 0, s: 0.92, rot: 0, open: 0, a: 1 };
  const lado = mobile ? 0 : 0.5;
  const topo = mobile ? 0.5 : 0;
  const fim: Estado = { ...h, rot: 4 * PI, a: mobile ? 0.6 : 1 };
  return [
    { id: 'inicio', e: h },
    { id: 'abordagem', e: { x: lado, y: topo, s: mobile ? 0.8 : 1.12, rot: 0.8 * PI, open: 0.7, a: mobile ? 0.22 : 0.4 } },
    { id: 'procedimentos', e: { x: lado, y: topo, s: mobile ? 0.9 : 1.4, rot: 1.6 * PI, open: 1, a: mobile ? 0.16 : 0.24 } },
    { id: 'consulta', e: { x: lado, y: topo, s: 1, rot: 2.4 * PI, open: 0.5, a: 0 } },
    { id: 'medico', e: { x: mobile ? 0 : 0.55, y: topo, s: mobile ? 0.8 : 1.05, rot: 3.2 * PI, open: 0.35, a: mobile ? 0.2 : 0.5 } },
    { id: 'duvidas', e: { x: lado, y: topo, s: 1, rot: 3.5 * PI, open: 0.2, a: 0 } },
    { id: 'agendar', e: fim },
  ];
}

const suave = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

// Superfície paramétrica da fita. open (0..1) muda raio, largura e ondulação suave.
function ponto(u: number, v: number, open: number, out: number[], i: number) {
  const R = 1.75 + 0.45 * open;
  const w = 0.5 - 0.12 * open;
  const phi = (TWIST * u) / 2;
  const onda = 0.1 * open * Math.sin(2 * u);
  const r = R + v * w * Math.cos(phi);
  out[i] = r * Math.cos(u);
  out[i + 1] = r * Math.sin(u);
  out[i + 2] = v * w * Math.sin(phi) + onda;
}

function montarGeometria(su: number, sv: number) {
  const g = new BufferGeometry();
  const n = (su + 1) * (sv + 1);
  g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(n * 3), 3));
  const idx: number[] = [];
  for (let i = 0; i < su; i++) {
    for (let j = 0; j < sv; j++) {
      const a = i * (sv + 1) + j, b = a + 1, c = a + sv + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  g.setIndex(idx);
  return g;
}

function atualizar(g: BufferGeometry, su: number, sv: number, open: number) {
  const pos = g.getAttribute('position') as BufferAttribute;
  const nor = g.getAttribute('normal') as BufferAttribute;
  const p: number[] = [0, 0, 0], a: number[] = [0, 0, 0], b: number[] = [0, 0, 0];
  const e = 1e-3;
  for (let i = 0; i <= su; i++) {
    const u = (i / su) * 2 * PI;
    for (let j = 0; j <= sv; j++) {
      const v = (j / sv) * 2 - 1;
      const k = i * (sv + 1) + j;
      ponto(u, v, open, p, 0);
      pos.setXYZ(k, p[0], p[1], p[2]);
      ponto(u + e, v, open, a, 0);
      ponto(u - e, v, open, b, 0);
      const du = [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
      ponto(u, v + e, open, a, 0);
      ponto(u, v - e, open, b, 0);
      const dv = [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
      let nx = du[1] * dv[2] - du[2] * dv[1];
      let ny = du[2] * dv[0] - du[0] * dv[2];
      let nz = du[0] * dv[1] - du[1] * dv[0];
      const l = Math.hypot(nx, ny, nz) || 1;
      nor.setXYZ(k, nx / l, ny / l, nz / l);
    }
  }
  pos.needsUpdate = true;
  nor.needsUpdate = true;
}

// Ambiente simples gerado no código: sala escura com uma luz de estúdio marfim e um painel terracota fixo.
function ambiente(renderer: WebGLRenderer) {
  const s = new Scene();
  // cúpula com degradê vertical: grafite no chão, cinza frio no alto
  const dome = new SphereGeometry(30, 48, 24);
  const cores: number[] = [];
  const pos = dome.getAttribute('position');
  const baixo = new Color('#15171b'), alto = new Color('#80868e'), c = new Color();
  for (let i = 0; i < pos.count; i++) {
    const t = Math.pow(Math.max(0, (pos.getY(i) / 30 + 0.25) / 1.25), 1.1);
    c.copy(baixo).lerp(alto, t);
    cores.push(c.r, c.g, c.b);
  }
  dome.setAttribute('color', new Float32BufferAttribute(cores, 3));
  s.add(new Mesh(dome, new MeshBasicMaterial({ vertexColors: true, side: BackSide })));
  const painel = (cor: string, k: number, w: number, h: number, pos: [number, number, number]) => {
    const c = new Color(cor).multiplyScalar(k);
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: c, side: DoubleSide, toneMapped: false }));
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  painel('#EFEBE4', 4, 22, 9, [-12, 14, 10]); // luz principal, marfim
  painel('#EFEBE4', 3.5, 2.6, 26, [18, 4, -4]); // filete de contorno
  painel('#EFEBE4', 1.4, 2.2, 26, [-18, 0, -8]);
  painel('#C2563A', 7, 10, 16, [16, -6, 8]); // reflexo terracota, fixo
  painel('#8A8F96', 0.9, 40, 8, [0, -16, 0]); // chão frio
  const pm = new PMREMGenerator(renderer);
  const rt = pm.fromScene(s, 0.035);
  pm.dispose();
  return rt.texture;
}

function webglOk() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}
export { webglOk };

export function iniciarCena({ canvas, mobile, quadro }: OpcoesCena) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);
  const dprMax = mobile ? 1.5 : 2;

  const scene = new Scene();
  scene.environment = ambiente(renderer);
  scene.environmentIntensity = 1;
  const camera = new PerspectiveCamera(32, 1, 0.1, 50);
  camera.position.set(0, 0, 9);

  const su = mobile ? 120 : 280, sv = mobile ? 10 : 22;
  const geo = montarGeometria(su, sv);
  atualizar(geo, su, sv, 0);
  const mat = new MeshPhysicalMaterial({
    color: new Color('#3a3d42'), metalness: 1, roughness: mobile ? 0.34 : 0.26,
    clearcoat: mobile ? 0 : 1, clearcoatRoughness: 0.06, envMapIntensity: 1.7, side: DoubleSide,
  });
  const fita = new Mesh(geo, mat);
  const grupo = new Group();
  grupo.add(fita);
  scene.add(grupo);
  scene.add(new AmbientLight('#EFEBE4', 0.15));
  const luz = new PointLight('#EFEBE4', 38, 0, 2);
  luz.position.set(2, 2, 5);
  scene.add(luz);

  // estado atual (suavizado) e alvo (vindo da rolagem)
  let alvo: Estado = estados(mobile)[0].e;
  const atual: Estado = { ...alvo };
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  let abertoGeo = 0;
  let largura = 0, altura = 0;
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
      const el = document.getElementById(id);
      if (!el) return { y: 0, e };
      const r = el.getBoundingClientRect();
      const topo = r.top + window.scrollY;
      const y = id === 'inicio' ? 0 : id === 'agendar' ? topo + r.height - altura : topo + r.height / 2 - altura / 2;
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
    const esc = atual.s * ajuste;
    grupo.scale.setScalar(esc);
    grupo.position.set((atual.x * larg) / 2, (atual.y * alt) / 2, 0);
    grupo.rotation.x = -0.85 + mouse.y * 0.3;
    grupo.rotation.y = mouse.x * 0.45;
    fita.rotation.z = t * 0.07 + atual.rot;
    luz.position.set(mouse.x * 5, -mouse.y * 4 + 1, 5);
    scene.environmentRotation.y = mouse.x * 0.5;
    scene.environmentRotation.x = mouse.y * 0.25;
    if (Math.abs(atual.open - abertoGeo) > 0.004) {
      abertoGeo = atual.open;
      atualizar(geo, su, sv, abertoGeo);
    }
    canvas.style.opacity = String(Math.max(0, Math.min(1, atual.a)));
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
  const ro = new ResizeObserver(medir);
  ro.observe(document.body);
  const onMouse = (ev: PointerEvent) => {
    if (ev.pointerType === 'touch') return;
    mouse.tx = (ev.clientX / window.innerWidth) * 2 - 1;
    mouse.ty = (ev.clientY / window.innerHeight) * 2 - 1;
  };
  addEventListener('pointermove', onMouse, { passive: true });

  let t0 = performance.now(), ultimo = t0, acc = 0, raf = 0, vivo = true;
  const passo = mobile ? 1000 / 30 : 0;
  function quadroLoop(now: number) {
    if (!vivo) return;
    raf = requestAnimationFrame(quadroLoop);
    const dt = Math.min(0.1, (now - ultimo) / 1000);
    ultimo = now;
    acc += dt * 1000;
    if (passo && acc < passo) return;
    const d = passo ? acc / 1000 : dt;
    acc = 0;
    alvo = alvoDaRolagem(window.scrollY);
    const k = 1 - Math.exp(-d * 5);
    (Object.keys(alvo) as (keyof Estado)[]).forEach((c) => (atual[c] = mix(atual[c], alvo[c], k)));
    const km = 1 - Math.exp(-d * 3);
    mouse.x = mix(mouse.x, mouse.tx, km);
    mouse.y = mix(mouse.y, mouse.ty, km);
    // sem mouse (celular): oscilação lenta automática
    if (mobile) { mouse.tx = Math.sin((now - t0) / 4200) * 0.5; mouse.ty = Math.cos((now - t0) / 5300) * 0.3; }
    if (document.hidden || atual.a < 0.01) return;
    aplicar((now - t0) / 1000);
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(quadroLoop);

  return {
    parar() { vivo = false; cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('pointermove', onMouse); renderer.dispose(); },
  };
}
