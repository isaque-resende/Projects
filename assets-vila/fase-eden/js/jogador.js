// Éden: o jogador (Adão), a câmera e os controles.
// Adão anda envolto em luz: antes da queda, uma veste de luz o cobria (tradição: Ellen G. White, Patriarcas e Profetas,
// cap. 2, p. 45; o texto diz só que "estavam nus, e não se envergonhavam", Gn 2.25). A luz cobre do colo aos joelhos e
// some aos poucos no pescoço, nos ombros e nos joelhos (braços e canelas à mostra); uma luz quente o acompanha e clareia o chão em volta.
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
import { vesteDeLuz } from './veste.js';

const [ix, , iz, ir] = LAY.inicio;
const ALTO = 3.8, PASSO = Math.sqrt(ALTO / 1.7);      // anda mais depressa e com passadas mais lentas, como quem tem pernas longas
const jog = ator(gJog, ALTO, ix, iz, -Math.PI / 2, 'Parado');
for (const n of ['Andar', 'Trote', 'Correr']) if (jog.A[n]) jog.A[n].timeScale = PASSO * 1.7 / ALTO;
globalThis.OLHO_NPC = jog.o;      // quem os animais acompanham com a cabeça (atores.js)

// ---------- a veste de luz (tradição, PP 45) ----------
const VESTE = vesteDeLuz(jog);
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

export { ajustaLente, jog, camera, ctl, tecla, JOY, toqueTela, fw, rt, mv, naArea, alturaEm, camPasso, CAM, livre, AURA, VESTE, ALTO, PASSO, rEden };
