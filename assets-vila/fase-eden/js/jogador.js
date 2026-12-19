// Éden: o jogador (Adão), a câmera e os controles.
// Adão anda envolto em luz: antes da queda, uma veste de luz o cobria (tradição: Ellen G. White, Patriarcas e Profetas,
// cap. 2, p. 45; o texto diz só que "estavam nus, e não se envergonhavam", Gn 2.25). O corpo vira uma silhueta clara e
// luminosa, e uma luz quente o acompanha e clareia o chão em volta.
// A câmera daqui é baixa e fica atrás dele, por dentro das trilhas: de cima, o jardim virava um gramado. Ela gira devagar
// para onde ele anda (andando para a câmera, não gira); afastando o zoom, ela sobe. Há ainda a câmera livre (camlivre.js).
import * as THREE from 'three';
import { criaControles } from '../../limpo-motor/controles.js';
import { criaCamLivre } from '../../limpo-motor/camlivre.js';
import { V3, LAY, E, renderer, scene } from './estado.js';
import { gJog } from './modelos.js';
import { terreno, arvoresPerto } from './cenario.js';
import { criaFolga } from '../../limpo-motor/folga.js';
import { ator } from './gente.js';

const [ix, , iz, ir] = LAY.inicio;
const jog = ator(gJog, 1.7, ix, iz, -Math.PI / 2, 'Parado');
globalThis.OLHO_NPC = jog.o;      // quem os animais acompanham com a cabeça (atores.js)

// ---------- a veste de luz (tradição, PP 45) ----------
const LUZ_VESTE = new THREE.MeshStandardMaterial({ color: 0xfff3d8, emissive: 0xffd98f, emissiveIntensity: 0.42, roughness: 0.5 });      // (mais forte, o corpo perdia a forma)
jog.o.traverse((m) => { if (m.isMesh) { m.material = LUZ_VESTE; m.castShadow = true; } });
const AURA = new THREE.PointLight(0xffe2a6, 6, 5.5, 1.6); AURA.position.set(0, 1.1, 0); jog.o.add(AURA);

const [AX0, AX1, AZ0, AZ1] = LAY.area, [ECX, ECZ, ERX, ERZ] = LAY.eden;
const rEden = (x, z) => Math.hypot((x - ECX) / ERX, (z - ECZ) / ERZ);      // 1 na borda da terra do Éden (depois, as colinas)
const naArea = (x, z) => x > AX0 && x < AX1 && z > AZ0 && z < AZ1 && rEden(x, z) < 0.95;
const alturaEm = (x, z) => terreno(x, z);

// ---------- câmera ----------
// lente fechada (como a do diorama): ~40° de largura; no celular em pé, o ângulo vertical abre até 58°
const camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.5, 900);
const LENTE = { base: 30, atual: 0 };
const ajustaLente = () => {
  const h = THREE.MathUtils.degToRad(40), v = 2 * Math.atan(Math.tan(h / 2) / camera.aspect);
  LENTE.base = LENTE.atual = Math.min(58, Math.max(26, THREE.MathUtils.radToDeg(v)));
  camera.fov = LENTE.atual; camera.updateProjectionMatrix();
};
ajustaLente();
const DMIN = 5, DMAX = 45;
const GIRO = { yaw: Math.PI / 2, ax: ix, az: iz };       // de que lado dele a câmera está (começa a leste: olha para o meio do jardim)
const CAM = { pos: V3(), olho: V3(), braco: 1, off: V3(), offO: V3(), perto: 0 };
const suave = (k, dt) => 1 - Math.exp(-k * dt);
// braço: se o chão fica entre o jogador e a câmera, ela chega mais perto em vez de subir
function braco(pj, alvo, dt) {
  const h = V3(pj.x, pj.y + 1.4, pj.z), q = V3(); let t = 1, folga0 = 1e9;
  for (let k = 1; k <= 40; k++) {
    q.lerpVectors(h, alvo, k / 40); const folga = q.y - terreno(q.x, q.z) - 1.2;
    if (folga < 0) { t = Math.max(0.3, (k - 1 + folga0 / Math.max(1e-3, folga0 - folga)) / 40); break; }
    folga0 = folga;
  }
  CAM.braco += (t - CAM.braco) * suave(t < CAM.braco ? 6 : 1.2, dt);
  const c = h.clone().lerp(alvo, CAM.braco); c.y = Math.max(c.y, terreno(c.x, c.z) + 1.2);
  return c;
}
const livre = criaCamLivre(E, () => [DMIN, DMAX]);
function camAlvo(pj, dt) {
  const mx = pj.x - GIRO.ax, mz = pj.z - GIRO.az, m = Math.hypot(mx, mz); GIRO.ax = pj.x; GIRO.az = pj.z;
  if (m > 1e-3 && m < 1 && !livre.aperto.esq && !livre.aperto.dir) GIRO.yaw += Math.sin(Math.atan2(-mx, -mz) - GIRO.yaw) * Math.min(1, dt * 1.15);      // seno: de frente para a câmera, ela não gira
  const el = THREE.MathUtils.degToRad(14 + 26 * Math.min(1, Math.max(0, (E.dist - 9) / 30)));
  const dir = livre.aplica(V3(Math.sin(GIRO.yaw) * Math.cos(el), Math.sin(el), Math.cos(GIRO.yaw) * Math.cos(el)));
  const alvo = braco(pj, pj.clone().addScaledVector(dir, E.dist), dt);
  return [alvo, pj.clone().add(V3(0, 1.05, 0))];
}
const FOLGA = criaFolga(arvoresPerto); if (globalThis.MODO_TESTE) globalThis.__FOLGA = FOLGA;
// a folga olha só a cabeça; aqui, os ombros e as pernas: um galho entre ele e a lente faz a câmera passar para a frente
// dele (um raio por quadro, em rodízio; nunca a menos de 4,5 m)
const LIMPO = [1, 1, 1, 1], RL = new THREE.Raycaster(); let vezL = 0, kL = 1;
function semGalho(pj, pos, dt) {
  const cab = V3(pj.x, pj.y + 1.3, pj.z), L = pos.distanceTo(cab); if (L < 5.4) return pos;
  const i = vezL++ % 4, lx = (pos.z - pj.z) / L, lz = -(pos.x - pj.x) / L, s = i % 2 ? 0.5 : -0.5;
  const de = V3(pj.x + lx * s, pj.y + (i < 2 ? 1.35 : 0.5), pj.z + lz * s), dir = pos.clone().sub(de), D = dir.length(); RL.set(de, dir.normalize()); RL.far = D; RL.camera = camera;
  const h = RL.intersectObjects(FOLGA.obst(), false).find((x) => x.distance > 5.2 && x.object.visible); LIMPO[i] = h ? (h.distance - 0.7) / D : 1;
  const t = Math.min(...LIMPO); kL += (t - kL) * suave(t < kL ? 7 : 0.9, dt);
  return cab.lerp(pos, kL);
}
function camPasso(dt, pj, primeira = false) {
  livre.passo(dt);
  const [alvo, olho] = camAlvo(pj, primeira ? 1 : dt);
  CAM.off.lerp(alvo.sub(pj), primeira ? 1 : suave(2.5, dt)); CAM.offO.lerp(olho.sub(pj), primeira ? 1 : suave(5, dt));
  CAM.pos.copy(pj).add(CAM.off); CAM.pos.y = Math.max(CAM.pos.y, terreno(CAM.pos.x, CAM.pos.z) + 1.0);
  CAM.pos.copy(FOLGA(V3(pj.x, pj.y + 1.3, pj.z), CAM.pos, primeira ? 1 : dt));      // nada alto entre ele e a câmera (folga.js)
  CAM.pos.copy(semGalho(pj, CAM.pos, primeira ? 1 : dt));
  CAM.olho.copy(pj).add(CAM.offO); FOLGA.mira(pj, CAM.olho);      // perto, mira o meio do corpo
  camera.position.copy(CAM.pos); camera.lookAt(CAM.olho);
}

// ---------- controles (do motor comum); as ações são ligadas em main.js ----------
const ctl = criaControles({ dom: renderer.domElement, E, zoom: () => [DMIN, DMAX], toqueCurtoAciona: false });
const { tecla, JOY, toqueTela } = ctl;
const fw = new THREE.Vector3(), rt = new THREE.Vector3(), mv = new THREE.Vector3();

export { ajustaLente, jog, camera, ctl, tecla, JOY, toqueTela, fw, rt, mv, naArea, alturaEm, camPasso, CAM, livre, AURA, rEden };
