// Éden: a mulher (Gn 2.21-25). Entra na cena em que é trazida a Adão (cenas.js) e, daí em diante, anda ao lado dele.
// O nome Eva só vem em Gn 3.20, depois da queda: até lá, o jogo diz "a mulher". Ela não tem falas: o texto só lhe dá voz em Gn 3.
// A estatura, um pouco menor que a de Adão, e a veste de luz são tradição (Ellen G. White, Patriarcas e Profetas, cap. 2, p. 45).
import * as THREE from 'three';
import { E, bate, fundo } from './estado.js';
import { gEva } from './modelos.js';
import { ator, anda, chao } from './gente.js';
import { terreno } from './cenario.js';
import { jog, naArea } from './jogador.js';
import { vesteDeLuz } from './veste.js';
import { ANIMAIS, CORPO, porte } from './animais.js';
import { INT } from './interacoes.js';

const MULHER = ator(gEva, 3.35, jog.o.position.x, jog.o.position.z, 0, 'Parado'); MULHER.o.visible = false;
const VESTE_M = vesteDeLuz(MULHER, 'mulher');

INT.pessoa('a mulher', MULHER, [
  '“E disse o SENHOR Deus: Não é bom que o homem esteja só; far-lhe-ei uma adjutora que esteja como diante dele.” (Gn 2.18)',
  'Contexto: “varoa” é, em hebraico, ishah (אִשָּׁה), e “varão”, ish (אִישׁ): as duas palavras soam parecidas, e o texto joga com isso (Gn 2.23). O nome Eva só vem depois, em Gn 3.20.',
  'Tradição: feita de uma costela, ela não devia dominar o homem nem ser pisada por ele, mas estar ao seu lado, como igual (Ellen G. White, Patriarcas e Profetas, cap. 2, p. 46).',
], { r: 3.6, verbo: 'olhar a mulher', titulo: '', quando: () => E.mulher && !E.leuMulher, fim: () => { E.leuMulher = true; } }).vira = true;

// ---------- ela anda ao lado de Adão ----------
const V = (x = 0, z = 0) => new THREE.Vector3(x, 0, z), LADO = 2.7, RASTRO = [];
const pisavel = (x, z, y) => naArea(x, z) && fundo(x, z) <= 0 && Math.abs(terreno(x, z) - y) < 1.2;
const reta = (a, b) => { const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(L / 0.5); for (let i = 1; i <= n; i++) { const k = i / n; if (!pisavel(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k, a.y)) return false; } return true; };
// um lugar livre ao lado dele, nunca entre ele e a câmera, nem dentro de um animal
let angulo = null, parada = true;
function lugarAoLado(pj, cam) {
  const c = Math.atan2(cam.x - pj.x, cam.z - pj.z), o = MULHER.o.position; let m = null, nota = 1e9;
  for (const g of [1.57, -1.57, 1.9, -1.9, 2.3, -2.3, 2.8, -2.8, 1.25, -1.25]) {
    const a = c + g, x = pj.x + Math.sin(a) * LADO, z = pj.z + Math.cos(a) * LADO;
    if (!pisavel(x, z, pj.y) || ANIMAIS.some((A) => A.st.o.visible && Math.hypot(A.st.o.position.x - x, A.st.o.position.z - z) < (CORPO[A.modelo] || 0.45) * porte(A.modelo) + 0.7)) continue;
    const n = Math.hypot(o.x - x, o.z - z) + (angulo === g ? -1.2 : 0); if (n < nota) { nota = n; m = { g, p: V(x, z) }; }
  }
  angulo = m ? m.g : null; return m ? m.p : null;
}
function mulherPasso(dt, pj, cam) {
  if (!E.mulher || E.cine) return;
  const o = MULHER.o; o.visible = true;
  const u = RASTRO[RASTRO.length - 1]; if (!u || Math.hypot(u.x - pj.x, u.z - pj.z) > 0.8) { RASTRO.push(pj.clone()); if (RASTRO.length > 80) RASTRO.shift(); }
  const d = Math.hypot(pj.x - o.position.x, pj.z - o.position.z);
  if (d > 45) { o.position.copy(RASTRO[0]); chao(MULHER); }      // (só se ficou muito para trás, fora da vista)
  let alvo = lugarAoLado(pj, cam);
  const falta = alvo ? Math.hypot(alvo.x - o.position.x, alvo.z - o.position.z) : d - LADO;
  if (parada && (falta < 1.3 && d > 1.6)) alvo = null; else if (falta < 0.25) { parada = true; alvo = null; } else parada = false;
  if (alvo && !parada) {
    // há tronco ou água funda no meio: ela vai pelas pegadas dele
    if (!reta(o.position, alvo)) { let i = RASTRO.length - 1; while (i > 0 && !reta(o.position, RASTRO[i])) i--; alvo = V(RASTRO[i].x, RASTRO[i].z); }
    const vel = Math.min(9.6, Math.max(1.7, falta * 1.9)), x = o.position.x, z = o.position.z;
    anda(MULHER, alvo, dt, vel);
    if (fundo(o.position.x, o.position.z) > 0) { const q = bate(o.position.x, o.position.z); if (q) { o.position.x = x; o.position.z = z; RASTRO.length > 1 && o.position.lerp(RASTRO[Math.max(0, RASTRO.length - 3)], Math.min(1, dt * 2)); } }
  } else { MULHER.toca('Parado'); let k = Math.atan2(pj.x - o.position.x, pj.z - o.position.z) + (angulo > 0 ? 0.9 : -0.9) - o.rotation.y; k = Math.atan2(Math.sin(k), Math.cos(k)); if (Math.abs(k) > 0.6) o.rotation.y += k * Math.min(1, dt * 2); }
  chao(MULHER);
}
export { MULHER, VESTE_M, mulherPasso, RASTRO };
