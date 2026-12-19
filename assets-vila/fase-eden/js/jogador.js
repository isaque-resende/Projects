// Éden: o jogador (Adão), a câmera e os controles.
// Adão anda envolto em luz: antes da queda, uma veste de luz o cobria (tradição: Ellen G. White, Patriarcas e Profetas,
// cap. 2, p. 45; o texto diz só que "estavam nus, e não se envergonhavam", Gn 2.25). A luz cobre o tronco e as pernas e
// some aos poucos no pescoço, nos punhos e nos tornozelos; uma luz quente o acompanha e clareia o chão em volta.
// A estatura também é tradição (PP 45, "muito maior" que a de hoje; História da Redenção, p. 21, mais de duas vezes).
// A câmera tem o ângulo fixo, alta e de quina, como a do diorama de Betfagé: não gira sozinha, não chega perto nem se
// afasta sozinha, e não desvia de nada. O mapa é que deixa a vista aberta ao longo das trilhas (tapa, em eden_blender.py);
// fora delas, debaixo de uma copa, o triângulo amarelo mostra onde ele está. Zoom e giro, só pela mão de quem joga.
import * as THREE from 'three';
import { criaControles } from '../../limpo-motor/controles.js';
import { criaCamLivre } from '../../limpo-motor/camlivre.js';
import { V3, LAY, E, renderer, scene } from './estado.js';
import { gJog } from './modelos.js';
import { terreno } from './cenario.js';
import { ator } from './gente.js';

const [ix, , iz, ir] = LAY.inicio;
const ALTO = 3.8, PASSO = Math.sqrt(ALTO / 1.7);      // anda mais depressa e com passadas mais lentas, como quem tem pernas longas
const jog = ator(gJog, ALTO, ix, iz, -Math.PI / 2, 'Parado');
for (const n of ['Andar', 'Trote', 'Correr']) if (jog.A[n]) jog.A[n].timeScale = PASSO * 1.7 / ALTO;
globalThis.OLHO_NPC = jog.o;      // quem os animais acompanham com a cabeça (atores.js)

// ---------- a veste de luz (tradição, PP 45) ----------
// a cor de vértice do modelo diz quanto da luz cobre cada ponto (1 = só luz). VESTE.value vai de 1 a 0 para apagá-la (a queda).
const VESTE = { value: 1 };
const corpos = []; jog.o.traverse((m) => { if (m.isMesh) corpos.push(m); });
for (const m of corpos) {
  m.geometry.setAttribute('aVeste', m.geometry.attributes.color); m.castShadow = true;
  m.material = m.material.clone(); m.material.vertexColors = false;
  m.material.onBeforeCompile = (s) => {
    s.uniforms.uVeste = VESTE;
    s.vertexShader = 'attribute vec4 aVeste; varying float vVeste;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvVeste = aVeste.r;');
    s.fragmentShader = 'uniform float uVeste; varying float vVeste;\n' + s.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat luz = smoothstep(0.0, 0.8, vVeste) * uVeste; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.31, 0.17), luz);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, nonPerturbedNormal, luz));')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat borda = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0); totalEmissiveRadiance += mix(vec3(0.62, 0.44, 0.21), vec3(1.0, 0.80, 0.48), borda) * (0.74 * luz + 0.55 * borda * (0.12 + 0.88 * luz) * uVeste);');
  };
  // o halo: uma casca um pouco maior que o corpo, que se desfaz na borda, para a luz não ter contorno de roupa
  for (const [folga, forca] of [[0.045, 0.32]]) {
    const halo = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    halo.onBeforeCompile = (s) => {
      s.uniforms.uVeste = VESTE;
      s.vertexShader = 'attribute vec4 aVeste; varying float vVeste; varying vec3 vNo, vVi;\n' + s.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvVeste = aVeste.r; transformed += normal * ' + folga.toFixed(3) + ' * aVeste.r;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvNo = transformedNormal; vVi = -mvPosition.xyz;');
      s.fragmentShader = 'uniform float uVeste; varying float vVeste; varying vec3 vNo, vVi;\n' + s.fragmentShader
        .replace('#include <color_fragment>', 'float f = max(0.0, dot(normalize(vNo), normalize(vVi))); diffuseColor = vec4(1.0, 0.74, 0.38, ' + forca.toFixed(2) + ' * f * f * f * vVeste * uVeste);');
    };
    halo.customProgramCacheKey = () => 'halo' + folga;
    const h = new THREE.SkinnedMesh(m.geometry, halo); h.name = 'Halo'; h.bind(m.skeleton, m.bindMatrix); h.frustumCulled = false; h.castShadow = h.receiveShadow = false; h.position.copy(m.position); h.quaternion.copy(m.quaternion); h.scale.copy(m.scale); m.parent.add(h);
  }
}
// e o clarão em volta dele, que fica atrás do corpo
const cl = document.createElement('canvas'); cl.width = cl.height = 128; { const c = cl.getContext('2d'), g = c.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [p, a] of [[0, 0.75], [0.3, 0.46], [0.6, 0.15], [1, 0]]) g.addColorStop(p, `rgba(255,214,140,${a})`); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }
const CLARAO = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cl), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.7 }));
// (um atrás do corpo e outro, fraco, na frente, de qualquer lado que se olhe: no meio dele, clareava só metade)
const VEU = new THREE.Sprite(CLARAO.material.clone()); VEU.material.opacity = 0.34;
const _la = new THREE.Vector3(), _ca = new THREE.Vector3();
for (const [c, lado] of [[CLARAO, 1.5], [VEU, -1.5]]) {
  c.position.set(0, 0.92, 0); c.scale.set(1.5, 2.2, 1); jog.o.add(c);
  c.onBeforeRender = (r, sc, cam) => { const e = c.matrixWorld.elements; _la.set(e[12], e[13], e[14]); _ca.setFromMatrixPosition(cam.matrixWorld); _la.sub(_ca).normalize().multiplyScalar(lado); e[12] += _la.x; e[13] += _la.y; e[14] += _la.z; };
}
const AURA = new THREE.PointLight(0xffe2a6, 6, 10, 1.6); AURA.position.set(0, 0.8, 0.6); jog.o.add(AURA);

const [AX0, AX1, AZ0, AZ1] = LAY.area, [ECX, ECZ, ERX, ERZ] = LAY.eden;
const rEden = (x, z) => Math.hypot((x - ECX) / ERX, (z - ECZ) / ERZ);      // 1 na borda da terra do Éden (depois, as colinas)
const naArea = (x, z) => x > AX0 && x < AX1 && z > AZ0 && z < AZ1 && rEden(x, z) < 0.95;
const alturaEm = (x, z) => terreno(x, z);

// ---------- câmera ----------
// lente fechada e câmera longe: a perspectiva fica quase plana, de maquete (no celular em pé, ~23° de largura)
const camera = new THREE.PerspectiveCamera(24, innerWidth / innerHeight, 0.5, 900);
const LENTE = { base: 24, atual: 0 };
const ajustaLente = () => {
  const h = THREE.MathUtils.degToRad(23), v = 2 * Math.atan(Math.tan(h / 2) / camera.aspect);
  LENTE.base = LENTE.atual = Math.min(46, Math.max(24, THREE.MathUtils.radToDeg(v)));
  camera.fov = LENTE.atual; camera.updateProjectionMatrix();
};
ajustaLente();
const DMIN = 15, DMAX = 60, YAW = Math.PI / 4;       // olha do sudeste (o mesmo lado do mapa em que nada alto tapa as trilhas)
const CAM = { pos: V3(), olho: V3(), sobe: 0 };
const suave = (k, dt) => 1 - Math.exp(-k * dt);
const livre = criaCamLivre(E, () => [DMIN, DMAX]);
function camPasso(dt, pj, primeira = false) {
  livre.passo(dt);
  // o ponto que ela olha segue Adão; na altura, mais devagar, para o relevo não balançar a tela
  const kx = primeira ? 1 : suave(9 * PASSO, dt), ky = primeira ? 1 : suave(2.5, dt);
  CAM.olho.x += (pj.x - CAM.olho.x) * kx; CAM.olho.z += (pj.z - CAM.olho.z) * kx; CAM.olho.y += (pj.y + 2 - CAM.olho.y) * ky;
  const el = THREE.MathUtils.degToRad(38 + 8 * Math.min(1, Math.max(0, (E.dist - 20) / 34)));
  const dir = livre.aplica(V3(Math.sin(YAW) * Math.cos(el), Math.sin(el), Math.cos(YAW) * Math.cos(el)));
  CAM.pos.copy(CAM.olho).addScaledVector(dir, E.dist);
  // só o morro a faz subir, devagar (nunca encurta)
  const falta = Math.max(0, terreno(CAM.pos.x, CAM.pos.z) + 2.5 - CAM.pos.y); CAM.sobe += (falta - CAM.sobe) * (primeira ? 1 : suave(1.5, dt)); CAM.pos.y += CAM.sobe;
  camera.position.copy(CAM.pos); camera.lookAt(CAM.olho);
}

// ---------- controles (do motor comum); as ações são ligadas em main.js ----------
const ctl = criaControles({ dom: renderer.domElement, E, zoom: () => [DMIN, DMAX], toqueCurtoAciona: false });
const { tecla, JOY, toqueTela } = ctl;
const fw = new THREE.Vector3(), rt = new THREE.Vector3(), mv = new THREE.Vector3();

export { ajustaLente, jog, camera, ctl, tecla, JOY, toqueTela, fw, rt, mv, naArea, alturaEm, camPasso, CAM, livre, AURA, VESTE, CLARAO, ALTO, PASSO, rEden };
