// Éden: liga os controles às ações e roda o laço do jogo. O jogador anda como Adão pelo jardim (Gn 2.8-20): olha o rio
// e os quatro braços, as duas árvores do meio, e dá nome aos animais. Esta primeira versão termina aí; as cenas da
// mulher, da queda, do "Onde estás?" e da saída para o leste vêm depois (roteiro.md).
import * as THREE from 'three';
import { E, LAY, fala, bate, fundo, scene, sun, renderer, CIRC, CAIXAS, botao, textoBotao } from './estado.js';
import { terreno, AGUA, SOL_DIR, FRUTOS, canteirosPasso } from './cenario.js';
import { MIX } from './gente.js';
import { ajustaLente, jog, camera, ctl, tecla, JOY, toqueTela, fw, rt, mv, naArea, alturaEm, camPasso, CAM, ALTO, PASSO } from './jogador.js';
import { criaMarcador } from '../../limpo-motor/marcador.js';
import { criaCaminho } from '../../limpo-motor/caminho.js';
import { INT } from './interacoes.js';
import { ANIMAIS, animaisPasso } from './animais.js';
import { FAUNA, faunaPasso } from './fauna.js';
import { SERPENTE, CABECA, serpentePasso } from './serpente.js';
import { CINE, CENA, cenasPasso } from './cenas.js';

// ---------- o botão de ação ----------
function acionar() {
  if (E.fora || E.cine) return;
  if (E.int) { INT.usa(E.int, null, jog.o.position); return; }      // olhar / dar nome (interacoes.js, animais.js)
}
ctl.aoAcionar = acionar; botao.onclick = () => acionar();
// tocar no chão: anda até lá, desviando das árvores (caminho.js)
const caminho = criaCaminho({ terreno: (x, z) => terreno(x, z), livreC: (x, z) => naArea(x, z) && fundo(x, z) <= 0, profundidade: fundo });
const rayT = new THREE.Raycaster(), ndcT = new THREE.Vector2();
ctl.aoToque = (e) => {
  if (E.fora || E.cine) return;
  ndcT.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); rayT.setFromCamera(ndcT, camera); rayT.camera = camera;
  const h = rayT.intersectObjects(scene.children, true).find((x) => x.object.visible && !x.object.isSkinnedMesh && !x.object.isSprite && !x.object.isInstancedMesh && x.face && x.face.normal.y > -0.2);
  if (h) { E.alvoToque = h.point.clone(); E.TRILHA = caminho(jog.o.position, E.alvoToque); }
};

// ---------- laço ----------
const marca = criaMarcador(scene, camera, jog.o, { altura: ALTO + 0.8 });
const relogio = new THREE.Clock();
let primeira = true;
const laco = (forca) => {
  const dt = forca || Math.min(relogio.getDelta(), 0.05), t = relogio.elapsedTime;
  for (const m of MIX) if (m.getRoot().visible) m.update(dt);      // (os animais longe da vista nem se mexem)
  camera.getWorldDirection(fw); fw.setY(0).normalize(); rt.set(-fw.z, 0, fw.x);
  mv.set(0, 0, 0);
  if (!E.fora && !E.cine) {
    if (tecla.KeyW || tecla.ArrowUp) mv.add(fw); if (tecla.KeyS || tecla.ArrowDown) mv.sub(fw);
    if (tecla.KeyD || tecla.ArrowRight) mv.add(rt); if (tecla.KeyA || tecla.ArrowLeft) mv.sub(rt);
    if (JOY.on && Math.hypot(JOY.x, JOY.y) > 0.15) mv.addScaledVector(fw, -JOY.y).addScaledVector(rt, JOY.x);
    if (mv.lengthSq() > 0) E.alvoToque = null;
    else if (E.alvoToque) {
      const T_ = E.TRILHA || []; while (T_.length > 1 && Math.hypot(T_[0].x - jog.o.position.x, T_[0].z - jog.o.position.z) < 0.3) T_.shift();
      mv.subVectors(T_.length ? T_[0] : E.alvoToque, jog.o.position).setY(0); if (mv.length() < 0.15 && T_.length <= 1) { E.alvoToque = null; E.TRILHA = []; mv.set(0, 0, 0); } else if (mv.length() < 0.15) T_.shift();
    }
  }
  const pj = jog.o.position;
  let andou = false;
  if (mv.lengthSq() > 0) {
    mv.normalize(); const dispara = E.correndo || tecla.ShiftLeft || tecla.ShiftRight, corre = dispara || (JOY.on && Math.hypot(JOY.x, JOY.y) > 0.9) || (E.alvoToque && E.alvoToque.distanceTo(pj) > 6);
    const v = (dispara ? 6.2 : corre ? 4.6 : 2.2) * PASSO * dt, nx = pj.x + mv.x * v, nz = pj.z + mv.z * v;
    const f0 = fundo(pj.x, pj.z);
    const livre = (x, z) => { if (!naArea(x, z) || terreno(x, z) > pj.y + 0.55) return false; const f = fundo(x, z); return f <= 0 || f < f0 - 1e-4; };
    const x0 = pj.x, z0 = pj.z;
    if (livre(nx, nz)) { pj.x = nx; pj.z = nz; } else if (Math.abs(mv.x) > 0.2 && livre(nx, pj.z)) pj.x = nx; else if (Math.abs(mv.z) > 0.2 && livre(pj.x, nz)) pj.z = nz;
    else {      // raspando numa quina: tenta desviar um pouco para cada lado antes de desistir do toque
      let foi = false; for (const g of [0.6, -0.6, 1.2, -1.2]) { const c = Math.cos(g), s = Math.sin(g), dx = (mv.x * c + mv.z * s) * v, dz = (-mv.x * s + mv.z * c) * v; if (livre(pj.x + dx, pj.z + dz)) { pj.x += dx; pj.z += dz; foi = true; break; } }
      if (!foi) E.alvoToque = null;
    }
    andou = Math.hypot(pj.x - x0, pj.z - z0) > v * 0.3;
    let d = Math.atan2(mv.x, mv.z) - jog.o.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); jog.o.rotation.y += d * Math.min(1, dt * 12);
    if (andou) jog.toca(dispara ? 'Correr' : corre ? 'Trote' : 'Andar');      // (o botão Correr, ou Shift: corre; o direcional no fim ou o toque longe: trota)
  }
  const chao = alturaEm(pj.x, pj.z);
  if (E.jogNoChao && pj.y - chao > 0.55) E.jogNoChao = false;
  if (E.jogNoChao) pj.y += (chao - pj.y) * Math.min(1, dt * 18);
  else { E.jogVy -= 14 * dt; pj.y += E.jogVy * dt; if (pj.y <= chao) { pj.y = chao; E.jogVy = 0; E.jogNoChao = true; } }
  if (!E.jogNoChao) jog.toca(E.jogVy > 0 ? 'Pulo_Ar' : 'Pulo_Queda');
  else if (!andou) jog.toca('Parado');

  // sair do jardim e voltar: a legenda (uma vez cada)
  const dentro = Math.hypot(pj.x - LAY.jardim[0], pj.z - LAY.jardim[1]) < LAY.jardim[2];
  if (E.dentro !== undefined && dentro !== E.dentro && !E.fora && !E.cine) {
    if (!dentro && !E.saiu) { E.saiu = true; fala('Fora do jardim: a terra do Éden. O jardim fica nela, “da banda do Oriente” (Gn 2.8).'); setTimeout(() => fala(''), 7000); }
    else if (dentro && E.saiu && !E.voltou) { E.voltou = true; fala('De volta ao jardim. “E tomou o SENHOR Deus o homem e o pôs no jardim do Éden para o lavrar e o guardar.” (Gn 2.15)'); setTimeout(() => fala(''), 8000); }
  }
  E.dentro = dentro;

  // os animais, a água e os frutos da árvore da vida (um brilho que respira)
  animaisPasso(dt, pj, jog.o.rotation.y, camera.position); faunaPasso(dt, pj, camera.position); serpentePasso(pj); cenasPasso(dt);
  if (AGUA) AGUA.material.emissiveIntensity = 0.3 + 0.08 * Math.sin(t * 1.3);
  if (FRUTOS[0]) FRUTOS[0].material.emissiveIntensity = 0.45 + 0.15 * Math.sin(t * 1.7);

  // o botão: olhar ou dar nome
  E.int = E.fora || E.cine ? null : INT.perto(pj);
  const txt = E.int ? E.int.verbo : '';
  if (txt) textoBotao((toqueTela ? '' : 'E: ') + txt);
  botao.style.display = txt && !E.fora && !E.cine ? 'block' : 'none';
  ctl.marcaPino(botao.style.display === 'block' ? 'olhar' : '');

  // câmera e sol
  E.dist += (E.distAlvo - E.dist) * Math.min(1, dt * 4);
  camPasso(dt, pj, primeira || CINE.C.corteVolta); primeira = false; CINE.C.corteVolta = false;
  sun.position.copy(pj).addScaledVector(SOL_DIR, 40); sun.target.position.copy(pj);
  if (CINE.passo(dt)) { const a = CINE.C.alvo; sun.position.copy(a).addScaledVector(SOL_DIR, 40); sun.target.position.copy(a); }
  canteirosPasso(camera.position, pj, CENA.fase === 'setimo' && CINE.C.i < 3);      // (nos planos de longe, a mata inteira)
  marca.passo(pj, t, CAM.pos.distanceTo(pj), !E.fora && !E.cine);
  renderer.render(scene, camera);
};
if (!(globalThis.MODO_TESTE && new URLSearchParams(location.search).has('parado'))) renderer.setAnimationLoop(() => laco());
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; ajustaLente(); });

// para os testes automáticos: abrir com ?teste (ou pelo teste.html) e usar TESTE no console
if (globalThis.MODO_TESTE) globalThis.TESTE = { caminho, MIX, E, jog, laco, marca, tecla, bate, alturaEm: (x, z) => terreno(x, z), chaoTerra: terreno, scene, camera, CIRC, CAIXAS, renderer, LAY, acionar, INT, CINE, CENA, ANIMAIS, FAUNA, SERPENTE, CABECA };
if (globalThis.MODO_TESTE && new URLSearchParams(location.search).has('eva')) { const [{ baixar }, { ator }, { vesteDeLuz }] = await Promise.all([import('../../limpo-motor/base.js'), import('./gente.js'), import('./veste.js')]); const ev = ator(await baixar('../personagens/eva.glb'), 3.35, jog.o.position.x, jog.o.position.z, 0, 'Parado'); vesteDeLuz(ev, true); ev.o.visible = false; globalThis.EVA_TESTE = ev; }
if (globalThis.MODO_TESTE && new URLSearchParams(location.search).has('eva')) { const [{ baixar }, { ator }, { vesteDeLuz }] = await Promise.all([import('../../limpo-motor/base.js'), import('./gente.js'), import('./veste.js')]); const ev = ator(await baixar('../personagens/eva.glb'), 3.35, jog.o.position.x, jog.o.position.z, 0, 'Parado'); vesteDeLuz(ev, true); ev.o.visible = false; globalThis.EVA_TESTE = ev; }
